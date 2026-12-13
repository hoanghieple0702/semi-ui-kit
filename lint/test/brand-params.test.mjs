// node --test lint/test — the brand generator's params (brand/params.mjs) and the sample-brand comparison a core change
// of them is checked on (brand/compare.mjs, `semi-brand compare`).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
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
