// node --test lint/test — the brand generator's params (brand/params.mjs) and the sample-brand comparison a core change
// of them is checked on (brand/compare.mjs, `semi-brand compare`).
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { PARAMS, mergeParams } from "../../brand/params.mjs";
import { generateBrand } from "../../brand/generate.mjs";
import { compareSamples, comparisonOk } from "../../brand/compare.mjs";
import { SAMPLES } from "../../brand/samples.mjs";

const tokens = JSON.parse(readFileSync(new URL("../../tokens/tokens.json", import.meta.url), "utf8"));

test("params: default params give the same brand as no params", () => {
  const brand = { name: "T", package: "@t/b", primary: "#2563EB", secondary: "#9333EA", fonts: { sans: "Geist" } };
  assert.equal(generateBrand(brand, { tokens }).css, generateBrand(brand, { tokens, params: mergeParams({}) }).css);
  assert.equal(mergeParams({ hoverStep: 0.1 }).hoverStep, 0.1);
});

test("compare: every sample brand passes with the current params", () => {
  const ok = compareSamples({ tokens });
  assert.equal(ok.length, SAMPLES.length);
  assert.ok(comparisonOk(ok), ok.filter((r) => r.after.fails?.length).map((r) => `${r.name}: ${r.after.fails}`).join("\n"));
});

const CLI = fileURLToPath(new URL("../../brand/cli.mjs", import.meta.url));
const compare = (...args) => spawnSync(process.execPath, [CLI, "compare", ...args], { encoding: "utf8" });
/** The "Xanh lá" row: its hover before and after. */
const hovers = (out) => [...out.split("\n").find((l) => l.startsWith("Xanh lá")).matchAll(/hover (#[0-9a-f]{6})/g)].map((m) => m[1]);

test("semi-brand compare: exits 0, and --params applies the value to the after column", () => {
  const plain = compare();
  assert.equal(plain.status, 0, plain.stderr);
  const [was, same] = hovers(plain.stdout);
  assert.equal(was, same);
  const dir = mkdtempSync(join(tmpdir(), "semi-compare-"));
  writeFileSync(join(dir, "p.json"), JSON.stringify({ hoverStep: 0.09 }));
  const changed = compare("--params", join(dir, "p.json"));
  assert.equal(changed.status, 0, changed.stderr);
  const [before, after] = hovers(changed.stdout);
  assert.equal(before, was);
  assert.notEqual(after, was);
  rmSync(dir, { recursive: true });
});

test("semi-brand compare: --params that would check nothing exits 2 (missing, not JSON, not an object, unknown key)", () => {
  const dir = mkdtempSync(join(tmpdir(), "semi-compare-"));
  const file = join(dir, "p.json");
  assert.equal(compare("--params", file).status, 2, "missing file");
  assert.equal(compare("--params").status, 2, "no file named");
  for (const bad of ["not json", "null", "[]", "0.09", JSON.stringify({ $semiLab: 1, params: { hoverStep: 0.09 } }), JSON.stringify({ hoverstep: 0.09 })]) {
    writeFileSync(file, bad);
    const r = compare("--params", file);
    assert.equal(r.status, 2, bad);
    assert.match(r.stderr, /--params/, bad);
  }
  rmSync(dir, { recursive: true });
});
