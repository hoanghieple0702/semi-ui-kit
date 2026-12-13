// CHANGELOG fragments (#404): a PR adds changelog.d/<issue>-<slug>.md instead of editing CHANGELOG.md, so PRs do not
// conflict each time main moves. `npm run bump` moves them into the one "## Unreleased" section.
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const HEADING = "## Unreleased";
// The heading with its line end (LF, CRLF or none at the end of the file) and the blank lines after it.
const SECTION = /^## Unreleased[^\S\n]*(?:\n[^\S\n]*)*(?:\n|(?![\s\S]))/m;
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
  const eol = log.includes("\r\n") ? "\r\n" : "\n";
  if (!SECTION.test(log)) {
    const at = log.search(/^## /m);
    log = at < 0 ? `${log.trimEnd()}${eol}${eol}${HEADING}${eol}` : `${log.slice(0, at)}${HEADING}${eol}${eol}${log.slice(at)}`;
  }
  const entries = files.map((f) => readFileSync(f, "utf8").trim().replace(/\r?\n/g, eol));
  const next = log.replace(SECTION, () => `${HEADING}${eol}${eol}${entries.join(eol + eol)}${eol}${eol}`);
  // The fragments are deleted below: never without their text in the file.
  if (!entries.every((e) => next.includes(e))) throw new Error(`${path}: could not add the fragments under "${HEADING}"`);
  writeFileSync(path, next);
  for (const f of files) rmSync(f);
  return files.length;
}
