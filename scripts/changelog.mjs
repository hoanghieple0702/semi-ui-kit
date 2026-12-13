// CHANGELOG fragments (#404): a PR adds changelog.d/<issue>-<slug>.md instead of editing CHANGELOG.md, so PRs do not
// conflict each time main moves. `npm run bump` moves them into the one "## Unreleased" section.
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const HEADING = "## Unreleased";
const fragmentFiles = (root) => {
  const dir = join(root, "changelog.d");
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f !== "README.md" && !f.startsWith("."))
    .sort()
    .map((f) => join(dir, f));
};

/** Every fragment is a markdown list without headings (a heading would split the release's section). */
export function fragmentErrors(root) {
  return fragmentFiles(root).flatMap((path) => {
    const text = readFileSync(path, "utf8").trim();
    if (!path.endsWith(".md")) return [`${path}: not a .md file`];
    if (!text.startsWith("- ")) return [`${path}: must start with "- "`];
    if (/^#{1,6} /m.test(text)) return [`${path}: no headings in a fragment`];
    return [];
  });
}

/** Moves the fragments to the top of "## Unreleased" (added above the newest release when missing); returns their count. */
export function collectChangelog(root) {
  const errors = fragmentErrors(root);
  if (errors.length) throw new Error(errors.join("\n"));
  const files = fragmentFiles(root);
  if (!files.length) return 0;
  const path = join(root, "CHANGELOG.md");
  let log = readFileSync(path, "utf8");
  if (!new RegExp(`^${HEADING}$`, "m").test(log)) {
    const at = log.search(/^## /m);
    log = at < 0 ? `${log.trimEnd()}\n\n${HEADING}\n` : `${log.slice(0, at)}${HEADING}\n\n${log.slice(at)}`;
  }
  const entries = files.map((f) => readFileSync(f, "utf8").trim()).join("\n\n");
  log = log.replace(new RegExp(`^${HEADING}\n+`, "m"), () => `${HEADING}\n\n${entries}\n\n`);
  writeFileSync(path, log);
  for (const f of files) rmSync(f);
  return files.length;
}
