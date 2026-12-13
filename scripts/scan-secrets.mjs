#!/usr/bin/env node
// npm run check:secrets (#404): this repo is public. Fails on a credential in any file git would publish, and on the
// words in SEMI_FORBIDDEN_WORDS (one per line or comma separated; a repository secret in CI, never written here).
// A finding prints file, line and kind, never the value: CI logs are public too.
import { spawnSync } from "node:child_process";
import { readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const SECRET_PATTERNS = [
  ["private key", /-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----/],
  ["GitHub token", /\bgh[pousr]_[A-Za-z0-9]{36,}|\bgithub_pat_[A-Za-z0-9_]{50,}/],
  ["npm token", /\bnpm_[A-Za-z0-9]{36,}/],
  ["AWS access key id", /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/],
  ["Google API key", /\bAIza[0-9A-Za-z_-]{35}/],
  ["Slack token", /\bxox[abprs]-[0-9A-Za-z-]{20,}/],
  ["API secret key", /\bsk-(?:ant-|proj-|live-)?[A-Za-z0-9_-]{32,}|\b[sr]k_live_[A-Za-z0-9]{20,}/],
  ["password in a URL", /\b[a-z][a-z0-9+.-]*:\/\/[^\s/:@'"`$<{]+:(?![$<{]|\*+@)[^\s/@'"`]{6,}@[A-Za-z0-9.-]+\.[a-z]{2,}/],
];

export const forbiddenWords = (value = "") => value.split(/[\n,]/).map((w) => w.trim().toLowerCase()).filter(Boolean);

/** [{ line, kind }] of one file's text. */
export function scanText(text, words = []) {
  const found = [];
  text.split("\n").forEach((line, i) => {
    for (const [kind, pattern] of SECRET_PATTERNS) if (pattern.test(line)) found.push({ line: i + 1, kind });
    const lower = line.toLowerCase();
    words.forEach((w, n) => lower.includes(w) && found.push({ line: i + 1, kind: `forbidden word #${n + 1}` }));
  });
  return found;
}

/** A path as it may be printed: a forbidden word or a credential in a file name is masked. */
export function maskPath(file, words = []) {
  let out = file;
  for (const [, pattern] of SECRET_PATTERNS) out = out.replace(new RegExp(pattern.source, "g"), "***");
  for (const w of words) out = out.replace(new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"), "***");
  return out;
}

/** Scans tracked and not yet ignored files of the repo in `root`; binary files are skipped, their names are not. */
export function scanRepo(root, words = []) {
  const git = spawnSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], { cwd: root, encoding: "utf8", maxBuffer: 1 << 26 });
  if (git.status !== 0) throw new Error(`git ls-files failed: ${git.stderr || git.error}`);
  let binary = 0;
  const found = git.stdout.split("\0").filter(Boolean).flatMap((file) => {
    const path = join(root, file);
    if (!statSync(path, { throwIfNoEntry: false })?.isFile()) return [];
    const text = readFileSync(path, "utf8");
    const inName = scanText(file, words).map((f) => ({ ...f, file, line: 0 }));
    if (text.includes("\0")) return (binary++, inName);
    return [...inName, ...scanText(text, words).map((f) => ({ ...f, file }))];
  });
  return { found, binary };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const words = forbiddenWords(process.env.SEMI_FORBIDDEN_WORDS);
  const { found, binary } = scanRepo(process.cwd(), words);
  for (const f of found) console.error(`${maskPath(f.file, words)}:${f.line}: ${f.kind}`);
  if (found.length) process.exit(1);
  // CI sets the variable, empty when the repository secret is missing: a green step must not hide that.
  if (process.env.SEMI_FORBIDDEN_WORDS !== undefined && !words.length) console.log("::warning::No forbidden words checked: set the SEMI_FORBIDDEN_WORDS repository secret.");
  console.log(`no secrets found (${words.length} forbidden words checked, ${binary} binary files not read)`);
}
