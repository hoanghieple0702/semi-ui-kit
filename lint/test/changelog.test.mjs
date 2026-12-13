// node --test lint/test — changelog.d/ fragments (#404) end up in one "## Unreleased" section.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { collectChangelog, fragmentErrors } from "../../scripts/changelog.mjs";

const make = (log, fragments) => {
  const root = mkdtempSync(join(tmpdir(), "semi-log-"));
  mkdirSync(join(root, "changelog.d"));
  writeFileSync(join(root, "CHANGELOG.md"), log);
  writeFileSync(join(root, "changelog.d", "README.md"), "# not a fragment\n");
  for (const [name, text] of Object.entries(fragments)) writeFileSync(join(root, "changelog.d", name), text);
  return root;
};
const log = (root) => readFileSync(join(root, "CHANGELOG.md"), "utf8");

test("fragments go to the top of the existing Unreleased section and are deleted", () => {
  const root = make("# Changelog\n\n## Unreleased\n\n- old $& entry\n\n## 1.0.0\n\n- first\n", { "2-b.md": "- two costs $1\n", "1-a.md": "- one\n" });
  assert.equal(collectChangelog(root), 2);
  assert.equal(log(root), "# Changelog\n\n## Unreleased\n\n- one\n\n- two costs $1\n\n- old $& entry\n\n## 1.0.0\n\n- first\n");
  assert.equal(existsSync(join(root, "changelog.d", "1-a.md")), false);
  assert.equal(existsSync(join(root, "changelog.d", "README.md")), true);
  assert.equal(collectChangelog(root), 0);
  rmSync(root, { recursive: true });
});

test("Unreleased is added above the newest release when missing", () => {
  const root = make("# Changelog\n\n## 1.0.0\n\n- first\n", { "1-a.md": "- one\n" });
  collectChangelog(root);
  assert.equal(log(root), "# Changelog\n\n## Unreleased\n\n- one\n\n## 1.0.0\n\n- first\n");
  rmSync(root, { recursive: true });
});

test("CRLF files and a heading without a line end keep the entries", () => {
  const crlf = make("# Changelog\r\n\r\n## Unreleased\r\n\r\n- old\r\n", { "1-a.md": "- one\n  more\n" });
  collectChangelog(crlf);
  assert.equal(log(crlf), "# Changelog\r\n\r\n## Unreleased\r\n\r\n- one\r\n  more\r\n\r\n- old\r\n");
  const bare = make("# Changelog\n\n## Unreleased", { "1-a.md": "- one\n" });
  collectChangelog(bare);
  assert.equal(log(bare), "# Changelog\n\n## Unreleased\n\n- one\n\n");
  for (const root of [crlf, bare]) rmSync(root, { recursive: true });
});

test("a fragment with a heading or no bullet is rejected and nothing is written", () => {
  for (const bad of ["## 2.0.0\n- x\n", "- x\n\n## more\n", "just text\n"]) {
    const root = make("## Unreleased\n", { "1-a.md": "- ok\n", "2-b.md": bad });
    assert.equal(fragmentErrors(root).length, 1);
    assert.throws(() => collectChangelog(root), /2-b\.md/);
    assert.equal(log(root), "## Unreleased\n");
    assert.equal(existsSync(join(root, "changelog.d", "1-a.md")), true);
    rmSync(root, { recursive: true });
  }
});

test("the repo's own fragments are valid", () => {
  assert.deepEqual(fragmentErrors(fileURLToPath(new URL("../..", import.meta.url))), []);
});
