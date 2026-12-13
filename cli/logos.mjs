// The logo set (docs/LOGOS.md) for agents: find a logo's id, and copy the files an app shows into its public/logos.
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { normalize, root } from "./core.mjs";

export const KINDS = ["bank", "brand", "tech"];
let cache;
export const logos = () => (cache ??= JSON.parse(readFileSync(join(root, "logos/logos.json"), "utf8")));

const words = (s) => normalize(s).replace(/[^a-z0-9]+/g, " ").trim();
const flat = (s) => words(s).replaceAll(" ", "");

/** How well a logo answers the words: its id or a name / spelling, whole, inside the words, or as a prefix. */
function score(logo, q, qFlat) {
  if (logo.id === q.replaceAll(" ", "-")) return 100;
  let best = 0;
  for (const spelling of [logo.name, ...(logo.aliases ?? []), logo.id]) {
    const s = words(spelling);
    if (!s) continue;
    if (s === q || flat(spelling) === qFlat) best = Math.max(best, 90);
    // a statement line holds the spelling: "CIRCLE K 0123 HCM"
    else if (s.length > 2 && ` ${q} `.includes(` ${s} `)) best = Math.max(best, 50 + Math.min(s.length, 30));
    else if (` ${s} `.includes(` ${q} `)) best = Math.max(best, 45); // a whole word of the name: "MB" in "MB Bank"
    else if (qFlat.length > 2 && flat(spelling).startsWith(qFlat)) best = Math.max(best, 40);
    else if (qFlat.length > 3 && flat(spelling).includes(qFlat)) best = Math.max(best, 20);
  }
  return best;
}

/** Logos for a name, a statement spelling or an id, best first. */
export function searchLogos(query, { kind, limit = 10 } = {}) {
  const q = words(query);
  if (!q) return [];
  const qFlat = flat(query);
  return logos()
    .filter((l) => !kind || l.kind === kind)
    .map((l) => [score(l, q, qFlat), l])
    .filter(([s]) => s)
    .sort((a, b) => b[0] - a[0] || a[1].name.length - b[1].name.length)
    .slice(0, limit)
    .map(([, l]) => l);
}

/** The package files of one logo (the dark-ground version too, when there is one). */
function files(logo) {
  const dir = join(root, "logos", logo.kind === "tech" ? "tech" : `${logo.kind}s`);
  return [`${logo.id}.svg`, `${logo.id}.webp`, `${logo.id}-dark.svg`].filter((f) => existsSync(join(dir, f))).map((f) => [join(dir, f), f]);
}

/** Ids written in the app's code as <Logo name="…"> or logoSrc("…"), in files that import @semi/ui/logos. */
export function usedLogos(dir = ".") {
  const used = new Set();
  const skip = new Set(["node_modules", "public", "dist", "build", "out", "coverage"]);
  const walk = (at) => {
    for (const e of readdirSync(at, { withFileTypes: true })) {
      if (e.isDirectory()) {
        if (!skip.has(e.name) && !e.name.startsWith(".")) walk(join(at, e.name));
      } else if (/\.[cm]?[jt]sx?$/.test(e.name)) {
        const code = readFileSync(join(at, e.name), "utf8");
        if (!code.includes("@semi/ui/logos")) continue;
        for (const re of [/<Logo\b[^>]*?\bname=\{?\s*["'`]([a-z0-9-]+)["'`]/g, /\blogoSrc\(\s*["'`]([a-z0-9-]+)["'`]/g]) for (const m of code.matchAll(re)) used.add(m[1]);
      }
    }
  };
  walk(dir);
  return [...used].sort();
}

/** Copy the logos' files into `dir`. Returns the ids copied and the ids the set does not have. */
export function addLogos(ids, dir) {
  const byId = new Map(logos().map((l) => [l.id, l]));
  const added = [];
  const unknown = [];
  mkdirSync(dir, { recursive: true });
  for (const id of new Set(ids)) {
    const logo = byId.get(id);
    if (!logo) {
      unknown.push(id);
      continue;
    }
    for (const [from, name] of files(logo)) copyFileSync(from, join(dir, name));
    added.push(id);
  }
  return { added, unknown };
}

/** One search hit, as text. */
export const logoLine = (l) => `${l.id} — ${l.name} (${l.kind}${l.color ? `, ${l.color}` : ""}${l.bin ? `, BIN ${l.bin}` : ""}${l.category ? `, ${l.category}` : ""})`;
