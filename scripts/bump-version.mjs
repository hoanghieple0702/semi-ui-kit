#!/usr/bin/env node
// One version for the package and the plugin (AGENTS.md rule 5).
//   node scripts/bump-version.mjs 0.4.0   write it to every manifest, then rebuild
//                                         tokens.css (it stamps the version); moves the
//                                         changelog.d/ fragments into CHANGELOG.md (#404)
//   node scripts/bump-version.mjs --check exit 1 when the manifests or the pin disagree (npm run check)
// The marketplace (`semi`, repo semi-plugins, #320) pins the plugin to the release tag (docs/PLUGIN.md), never to main:
// push the tag right after the merge, then move the pin there.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { collectChangelog, fragmentErrors } from "./changelog.mjs";
import { PLUGIN_ID } from "../plugin/skills/semi-sync/scripts/plugin-id.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => JSON.parse(readFileSync(join(root, p), "utf8"));
const write = (p, data) => writeFileSync(join(root, p), JSON.stringify(data, null, 2) + "\n");

// [file, get, set].
const MANIFESTS = [
  ["package.json", (d) => d.version, (d, v) => (d.version = v)],
  ["package-lock.json", (d) => d.version, (d, v) => ((d.version = v), (d.packages[""].version = v))],
  ["plugin/plugin.json", (d) => d.version, (d, v) => (d.version = v)],
  ["plugin/.claude-plugin/plugin.json", (d) => d.version, (d, v) => (d.version = v)],
];
const fileOf = (p) => p;

const arg = process.argv[2];
if (!arg || arg === "--check") {
  const versions = MANIFESTS.map(([p, get]) => [p, get(read(fileOf(p)))]);
  const expected = versions[0][1];
  const off = versions.filter(([, v]) => v !== expected);
  const names = [read("plugin/plugin.json").name, read("plugin/.claude-plugin/plugin.json").name];
  const ids = [...names.filter((n) => n !== PLUGIN_ID).map((n) => `plugin manifest name "${n}", expected "${PLUGIN_ID}"`)];
  if (ids.length) {
    console.error(`plugin ids (#317):\n  ${ids.join("\n  ")}`);
    process.exit(1);
  }
  if (off.length) {
    console.error(`version mismatch (package.json is ${expected}):\n${off.map(([p, v]) => `  ${p}: ${v}`).join("\n")}`);
    process.exit(1);
  }
  const bad = fragmentErrors(root);
  if (bad.length) {
    console.error(`changelog.d (#404):\n  ${bad.join("\n  ")}`);
    process.exit(1);
  }
  console.log(`versions in sync (${expected})`);
  process.exit(0);
}

if (!/^\d+\.\d+\.\d+(-[\w.]+)?$/.test(arg)) {
  console.error(`not a semver version: ${arg}`);
  process.exit(1);
}
// First: a bad fragment stops the bump before anything is written.
console.log(`CHANGELOG.md: ${collectChangelog(root)} fragment(s) moved into "Unreleased"; head it with ${arg} and the date.`);
for (const [p, , set] of MANIFESTS) {
  const data = read(fileOf(p));
  set(data, arg);
  write(fileOf(p), data);
  console.log(`${p} → ${arg}`);
}
console.log(`merge, then push tag v${arg} right away and move the plugin pin in semi-plugins (docs/PLUGIN.md).`);
const res = spawnSync(process.execPath, [join(root, "scripts/build-tokens.mjs")], { stdio: "inherit" });
process.exit(res.status ?? 1);
