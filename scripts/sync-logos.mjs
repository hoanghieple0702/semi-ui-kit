#!/usr/bin/env node
// Re-syncs the logo set (logos/) from upstream vnlogos (docs/LOGOS.md). Maintainer tool; needs cwebp.
//   node scripts/sync-logos.mjs <new or existing clone of https://github.com/RinNguyens/vnlogos>
// Reads upstream data/*.json and logos/ only; runs none of upstream's code. Dishes and line icons are
// left out, as are the one-colour (-mono) files. Ids in upstream data/removed.json never come back.
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const upstream = resolve(process.argv[2] ?? "");
if (!process.argv[2] || !existsSync(join(upstream, "data/banks.json"))) {
  console.error("usage: node scripts/sync-logos.mjs <clone of RinNguyens/vnlogos>");
  process.exit(2);
}
const read = (p) => JSON.parse(readFileSync(join(upstream, p), "utf8"));
const commit = execFileSync("git", ["-C", upstream, "log", "-1", "--format=%H %cs"], { encoding: "utf8" }).trim().split(" ");
const removed = new Set(read("data/removed.json").removed.map((r) => (typeof r === "string" ? r : r.id)));
const keep = (list) => list.filter((e) => !removed.has(e.id)).sort((a, b) => a.id.localeCompare(b.id));
const out = join(root, "logos");
rmSync(out, { recursive: true, force: true });
for (const kind of ["banks", "brands", "tech"]) mkdirSync(join(out, kind), { recursive: true });

const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const seen = new Set();
function claim(id) {
  if (!ID.test(id) || id.endsWith("-dark") || seen.has(id)) throw new Error(`bad or repeated logo id: ${id}`);
  seen.add(id);
}
function copySvg(from, to) {
  const text = readFileSync(from, "utf8");
  if (/<script|<foreignObject|\son[a-z]+\s*=|(?:href=["']|url\(["']?)(?!#|data:image\/(?:png|jpeg);)/i.test(text))
    throw new Error(`unsafe SVG: ${from}`);
  copyFileSync(from, to);
}
const webp = (from, to, args) => execFileSync("cwebp", ["-quiet", ...args, from, "-o", to]);

const meta = []; // logos/logos.json: everything known about a logo
const index = { bank: {}, brand: {}, tech: {} }; // logos/index.json: what <Logo> needs

for (const b of keep(read("data/banks.json"))) {
  claim(b.id);
  const from = join(upstream, "logos/banks", b.id);
  let ext = "svg";
  if (existsSync(`${from}.svg`)) copySvg(`${from}.svg`, join(out, "banks", `${b.id}.svg`));
  else {
    ext = "webp";
    webp(`${from}.png`, join(out, "banks", `${b.id}.webp`), ["-q", "90"]);
  }
  index.bank[b.id] = [b.name, ext];
  meta.push({ id: b.id, kind: "bank", name: b.name, color: b.color, accent: b.accent, bin: b.bin, website: b.website });
}
for (const b of keep(read("data/brands.json"))) {
  claim(b.id);
  // 512 px tiles upstream; 128 px is sharp up to 64 CSS px on a 2x screen and keeps the package small.
  webp(join(upstream, "logos/brands", `${b.id}.png`), join(out, "brands", `${b.id}.webp`), ["-q", "85", "-resize", "128", "128"]);
  index.brand[b.id] = [b.name];
  meta.push({ id: b.id, kind: "brand", name: b.name, color: b.background, aliases: b.aliases, category: b.category, website: b.website });
}
for (const l of keep(read("data/tech.json").logos)) {
  claim(l.id);
  copySvg(join(upstream, "logos", l.files.icon), join(out, "tech", `${l.id}.svg`));
  if (l.files.dark) copySvg(join(upstream, "logos", l.files.dark), join(out, "tech", `${l.id}-dark.svg`));
  index.tech[l.id] = l.files.dark ? [l.name, "dark"] : [l.name];
  meta.push({ id: l.id, kind: "tech", name: l.name, color: l.hex ?? undefined, aliases: l.aliases.length ? l.aliases : undefined, category: l.categories.join(" "), website: l.website ?? undefined });
}

const lines = (list) => `[\n${list.map((e) => JSON.stringify(e)).join(",\n")}\n]`;
writeFileSync(join(out, "logos.json"), lines(meta) + "\n");
writeFileSync(join(out, "index.json"), JSON.stringify(index) + "\n");
writeFileSync(join(out, "source.json"), JSON.stringify({ repo: "https://github.com/RinNguyens/vnlogos", commit: commit[0], date: commit[1] }, null, 2) + "\n");
writeFileSync(
  join(out, "NOTICE.md"),
  `# Logo set notices

Source: [vnlogos](https://github.com/RinNguyens/vnlogos), commit \`${commit[0]}\` (${commit[1]}).

## Trademarks

Every logo here is a trademark (and often a copyright) of its owner. No licence to any logo is granted,
by vnlogos or by Semi. They are included only to identify the real bank, merchant or product next to its
own data or in a list to choose from. Semi is not affiliated with, endorsed by or sponsored by any owner.
Do not use a logo to suggest a relationship, in your own identity, on goods, or changed (recoloured,
cropped, distorted or combined with other marks). An owner's own brand rules win.

Removal: an owner can ask for a logo to be changed or removed by opening an issue at
<https://github.com/hoanghuynh296/semi-ui-kit/issues> or upstream at
<https://github.com/RinNguyens/vnlogos/issues/new?template=removal.yml>.

## vnlogos code and data (MIT)

The MIT licence below covers the data taken from vnlogos, not the logo images.

${readFileSync(join(upstream, "LICENSE"), "utf8").trim()}
`,
);
console.log(`logos: ${Object.entries(index).map(([k, v]) => `${Object.keys(v).length} ${k}`).join(", ")} from ${commit[0].slice(0, 7)}`);
