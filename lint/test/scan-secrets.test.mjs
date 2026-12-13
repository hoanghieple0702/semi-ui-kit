// node --test lint/test — the public repo's secrets and forbidden-word scan (#404). The fake values are put together at
// run time, so this file does not trip the scan.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { forbiddenWords, scanText } from "../../scripts/scan-secrets.mjs";

const x = (n) => "a1".repeat(n);
const SCRIPT = fileURLToPath(new URL("../../scripts/scan-secrets.mjs", import.meta.url));

test("each kind of credential is found; look-alikes are not", () => {
  const bad = [
    "-----BEGIN " + "RSA PRIVATE KEY-----",
    "gh" + `p_${x(18)}`,
    "github" + `_pat_${x(30)}`,
    "npm" + `_${x(18)}`,
    "AKIA" + "ABCDEFGHIJKLMNOP",
    "AIza" + x(18),
    "xoxb" + `-${x(12)}`,
    "sk" + `-ant-${x(20)}`,
    "sk" + `_live_${x(12)}`,
    "postgres://app:" + "hunter2hunter2@db.example.com/x",
    "postgres://app:" + "ab$cd{ef*gh@db.example.com/x",
  ];
  for (const line of bad) assert.equal(scanText(line).length, 1, line.slice(0, 6));
  for (const line of ["task-list-" + x(20), "ghp_test", "npm_config_cache", "https://${user}:${token}@github.com/a", "https://user:$TOKEN@github.com/a", "https://user:********@github.com/a", "http://localhost:3000/@semi/ui"]) assert.deepEqual(scanText(line), [], line);
});

test("forbidden words come from the environment, any case, and are never printed", () => {
  assert.deepEqual(forbiddenWords(" Zebra,quokka\n\n"), ["zebra", "quokka"]);
  assert.deepEqual(scanText("one\ntwo QUOKKA", ["zebra", "quokka"]), [{ line: 2, kind: "forbidden word #2" }]);
  const dir = mkdtempSync(join(tmpdir(), "semi-scan-"));
  spawnSync("git", ["init", "-q"], { cwd: dir });
  writeFileSync(join(dir, "a.md"), "hello\nQuokka here\n");
  writeFileSync(join(dir, ".gitignore"), "ignored.txt\n");
  writeFileSync(join(dir, "ignored.txt"), "quokka\n");
  const run = (words) => spawnSync(process.execPath, [SCRIPT], { cwd: dir, encoding: "utf8", env: { ...process.env, SEMI_FORBIDDEN_WORDS: words } });
  const hit = run("quokka");
  assert.equal(hit.status, 1);
  assert.equal(hit.stderr, "a.md:2: forbidden word #1\n");
  const none = run("");
  assert.equal(none.status, 0);
  assert.match(none.stdout, /^::warning::No forbidden words checked/);
  assert.doesNotMatch(run("zebra").stdout, /::warning::/);
  writeFileSync(join(dir, "for-Quokka.md"), "fine\n");
  assert.equal(run("quokka").stderr, "a.md:2: forbidden word #1\nfor-***.md:0: forbidden word #1\n");
  rmSync(dir, { recursive: true });
});
