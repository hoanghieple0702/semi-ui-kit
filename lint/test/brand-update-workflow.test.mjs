// node --test lint/test — the kit's semi-update.yml (/semi-brand): its shell steps run in bash with git remotes, npm,
// npx and gh stubbed, so a run that delivers nothing cannot end green.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parse } from "yaml";
import { updateWorkflow } from "../../plugin/skills/semi-brand/scripts/update-workflow.mjs";

const workflow = parse(updateWorkflow("owner/semi"));
const { build, pr } = workflow.jobs;
const named = (name) => [...build.steps, ...pr.steps].find((s) => s.name === name);
const rebuild = named("Rebuild with the newest @semi/ui release");
const check = named("Check the rebuilt kit");
const upload = named("Hand over the rebuilt files");
const openPr = named("Open a pull request");
const GENERATED = ["dist/brand.css", "dist/brand.json", "BRAND.md", "AGENTS.brand.md"];
const BOT = "41898282+github-actions[bot]@users.noreply.github.com";

/** Run one step's script as the runner does (bash -e) in a kit with committed files and a rebuilt-kit artifact. */
function run(step, env = {}) {
  const dir = mkdtempSync(join(tmpdir(), "semi-update-"));
  const kit = join(dir, "kit");
  const bin = join(dir, "bin");
  mkdirSync(join(kit, "dist"), { recursive: true });
  mkdirSync(bin);
  for (const f of [...GENERATED, "package.json", "package-lock.json", "README.md"]) writeFileSync(join(kit, f), "old\n");
  // The artifact the build job hands over, with a file it must not be able to add.
  const artifact = join(dir, "kit-artifact", "kit");
  mkdirSync(join(artifact, "dist"), { recursive: true });
  mkdirSync(join(artifact, ".github"));
  mkdirSync(join(artifact, "dist", "logo"));
  for (const f of [...GENERATED, "dist/logo/mark.svg", "dist/injected.js", "package.json", "package-lock.json", "README.md", ".github/injected"]) writeFileSync(join(artifact, f), "new\n");
  const stub = (name, body) => (writeFileSync(join(bin, name), `#!/bin/bash\n${body}\n`), chmodSync(join(bin, name), 0o755));
  const realGit = spawnSync("bash", ["-c", "command -v git"], { encoding: "utf8" }).stdout.trim();
  // Remote commands are faked; local ones are real.
  stub(
    "git",
    `while [ "$1" = "-c" ]; do shift 2; done
case "$1" in
  ls-remote) if [ "$2" = "--tags" ]; then [ -z "$NO_TAGS" ] && echo "abc refs/tags/v9.0.0"; elif [ -n "$BRANCH_BY" ]; then echo "abc refs/heads/x"; fi; exit 0 ;;
  fetch) exit 0 ;;
  push) echo "push $*" >> "$CALLS"; echo "dirty $(${realGit} status --porcelain | tr '\\n' ' ')" >> "$CALLS"; echo "committed $(${realGit} show --name-only --format= HEAD | sort | tr '\\n' ' ')" >> "$CALLS"; exit 0 ;;
  log) echo "$BRANCH_BY"; exit 0 ;;
esac
exec ${realGit} "$@"`,
  );
  stub("npm", "exit 0");
  stub(
    "npx",
    `[ "$2" = check ] && [ -n "$CHECK_FAILS" ] && exit 1
[ "$2" = build ] || exit 0
[ "$BUILD" = throws ] && exit 1
for f in ${GENERATED.join(" ")}; do echo "\${CONTENT:-old}" > "$f"; done
[ "$BUILD" = below-aa ] && exit 1
exit 0`,
  );
  stub(
    "gh",
    `echo "gh $*" >> "$CALLS"
if [ "$2" = list ]; then
  # As gh does: the states matching --state, only the --json fields, then the --jq filter (run by jq).
  state=open; fields=; filter=.
  while [ $# -gt 0 ]; do case "$1" in --state) state=$2 ;; --json) fields=$2 ;; --jq) filter=$2 ;; esac; shift; done
  for s in $PRS; do # PRS: states of the pull requests from the branch, ":fork" for one from a fork
    fork=false; case "$s" in *:fork) fork=true; s=\${s%:fork} ;; esac
    case "$state:$s" in all:*|open:OPEN|closed:CLOSED|closed:MERGED|merged:MERGED) echo "$s $fork" ;; esac # "closed" includes merged, as in gh
  done | jq -R -s --arg fields "$fields" '[split("\\n")[] | select(. != "") | split(" ") | {state: .[0], isCrossRepository: (.[1] == "true")} | with_entries(select(.key as $k | $fields | split(",") | index($k)))]' | jq -r "$filter"
  exit
fi
[ "$2" = create ] && [ -n "$PR_REFUSED" ] && exit 1
exit 0`,
  );
  const git = (...a) => spawnSync(realGit, a, { cwd: kit });
  git("init", "-q");
  git("config", "commit.gpgsign", "false");
  git("add", "-A");
  git("-c", "user.name=t", "-c", "user.email=t@t", "commit", "-qm", "kit");
  const out = join(dir, "output");
  const calls = join(dir, "calls");
  writeFileSync(out, "");
  writeFileSync(calls, "");
  const r = spawnSync("bash", ["-e", "-c", step.run], {
    cwd: kit,
    encoding: "utf8",
    env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, GITHUB_OUTPUT: out, CALLS: calls, RUNNER_TEMP: join(dir, "kit-artifact"), TAG: "v9.0.0", CHECK: "success", GIT_CONFIG_GLOBAL: "/dev/null", ...env },
  });
  const result = { status: r.status, log: r.stdout + r.stderr, output: readFileSync(out, "utf8"), calls: readFileSync(calls, "utf8") };
  rmSync(dir, { recursive: true });
  return result;
}

test("rebuild: reports whether the generated kit changed", () => {
  const same = run(rebuild);
  assert.equal(same.status, 0, same.log);
  assert.match(same.output, /changed=false/);
  const changed = run(rebuild, { CONTENT: "new" });
  assert.equal(changed.status, 0, changed.log);
  assert.match(changed.output, /changed=true/);
});

test("rebuild: a build that writes nothing fails; one that writes the files and exits 1 goes on to the check", () => {
  const thrown = run(rebuild, { BUILD: "throws" });
  assert.notEqual(thrown.status, 0);
  assert.match(thrown.log, /did not write/);
  assert.doesNotMatch(thrown.output, /changed=/);
  const belowAa = run(rebuild, { BUILD: "below-aa", CONTENT: "new" });
  assert.equal(belowAa.status, 0, belowAa.log);
  assert.match(belowAa.output, /changed=true/);
  assert.notEqual(run(rebuild, { NO_TAGS: "1" }).status, 0);
});

test("pull request: only the rebuilt files are committed; skipped when one is open", () => {
  const first = run(openPr);
  assert.equal(first.status, 0, first.log);
  assert.match(first.calls, /push .*semi-update\/v9\.0\.0[\s\S]*gh pr create/);
  // Nothing but the listed files is taken from the artifact, also inside dist/: no extra file in the work tree, no
  // other file changed.
  assert.match(first.log, /::warning::dist\/injected\.js is not in the pull request/);
  assert.doesNotMatch(first.log, /::warning::dist\/(brand|logo)/);
  assert.match(first.calls, /dirty \n/);
  assert.match(first.calls, /committed AGENTS\.brand\.md BRAND\.md dist\/brand\.css dist\/brand\.json dist\/logo\/mark\.svg package-lock\.json package\.json \n/);
  const already = run(openPr, { PRS: "OPEN", BRANCH_BY: BOT });
  assert.equal(already.status, 0, already.log);
  assert.doesNotMatch(already.calls, /push|pr create/);
});

test("pull request: closed without merging stays closed, with a notice; a merged one does not block", () => {
  const closed = run(openPr, { PRS: "CLOSED", BRANCH_BY: BOT });
  assert.equal(closed.status, 0, closed.log);
  assert.match(closed.log, /::notice::.*closed without merging/);
  assert.doesNotMatch(closed.calls, /push|pr create/);
  assert.match(run(openPr, { PRS: "MERGED" }).calls, /gh pr create/);
});

test("pull request: a pull request from a fork does not count, open or closed", () => {
  for (const state of ["OPEN:fork", "CLOSED:fork"]) {
    const r = run(openPr, { PRS: state });
    assert.equal(r.status, 0, r.log);
    assert.match(r.calls, /push .*semi-update\/v9\.0\.0[\s\S]*gh pr create/);
  }
  assert.match(run(openPr, { PRS: "OPEN:fork OPEN", BRANCH_BY: BOT }).calls, /^(?![\s\S]*pr create)/);
});

test("pull request: a refused gh pr create fails the run, also on the next one; others' commits are kept", () => {
  assert.notEqual(run(openPr, { PR_REFUSED: "1" }).status, 0);
  // The branch of the refused run is still there: try again, do not end green.
  const retry = run(openPr, { PR_REFUSED: "1", BRANCH_BY: BOT });
  assert.notEqual(retry.status, 0);
  assert.match(retry.calls, /gh pr create/);
  const theirs = run(openPr, { BRANCH_BY: "person@example.com" });
  assert.notEqual(theirs.status, 0);
  assert.doesNotMatch(theirs.calls, /push|pr create/);
});

test("failed check: the build job fails, still hands the files over, and the pull request is opened and says so", () => {
  assert.equal(run(check).status, 0);
  assert.notEqual(run(check, { CHECK_FAILS: "1" }).status, 0);
  assert.equal(check["continue-on-error"], undefined); // so the run stays red
  assert.match(upload.if, /!cancelled\(\)/);
  assert.match(pr.if, /!cancelled\(\) && needs\.build\.outputs\.changed == 'true'/);
  assert.equal(build.outputs.check, "${{ steps.check.outcome }}");
  const opened = run(openPr, { CHECK: "failure" });
  assert.equal(opened.status, 0, opened.log);
  assert.match(opened.calls, /gh pr create .*Semi update run: failure/);
});

test("token: only the pr job can write, it runs no npm, and nothing persists credentials", () => {
  assert.deepEqual(workflow.permissions, { contents: "read" });
  assert.deepEqual(build.permissions, { contents: "read" });
  assert.deepEqual(pr.permissions, { contents: "write", "pull-requests": "write" });
  // The pattern is checked too, so the line below it cannot pass for matching nothing.
  const runsNode = /\bnpm\b|\bnpx\b|\bnode\b|setup-node/;
  for (const hit of ["npm ci", "npx semi-brand check", "node x.mjs", "a && /usr/bin/node -e 1", "actions/setup-node@v4"]) assert.match(hit, runsNode);
  for (const miss of ["rm -rf node_modules", "cp -R nodes x", "actions/download-artifact@v4"]) assert.doesNotMatch(miss, runsNode);
  const text = (step) => `${step.run ?? ""}\n${step.uses ?? ""}`;
  assert.ok(build.steps.some((s) => runsNode.test(text(s))));
  for (const step of pr.steps) assert.doesNotMatch(text(step), runsNode);
  assert.doesNotMatch(JSON.stringify(build), /github\.token/);
  for (const job of [build, pr]) assert.equal(job.steps.find((s) => s.uses?.startsWith("actions/checkout")).with["persist-credentials"], false);
  assert.match(openPr.run, /core\.hooksPath=\/dev\/null commit/);
  assert.ok(build.steps.indexOf(rebuild) < build.steps.indexOf(check) && build.steps.indexOf(check) < build.steps.indexOf(upload));
  assert.equal(pr.needs, "build");
});
