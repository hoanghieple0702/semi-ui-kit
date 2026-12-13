// Control size tiers (#383): the token table and the generated CSS agree with the draft's numbers (docs/drafts/control-size-tiers.md).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const tokens = JSON.parse(read("tokens/tokens.json"));
const css = read("tokens/tokens.css");
const tiers = Object.fromEntries(Object.entries(tokens.product.controlSize).filter(([k]) => !k.startsWith("$")));

test("tiers: small 28 / regular 34 / large 40, rows control + 2 x inset (4 / 5 / 6), whole px (no 28.8 fractions)", () => {
  const px = (v) => Number(/^(\d+)px$/.exec(v)?.[1]);
  const regular = { control: tokens.shape["spacing-control"].value, row: tokens.shape["spacing-row"].value };
  const all = Object.values({ ...tiers, regular });
  assert.deepEqual(all.map((t) => [px(t.control), px(t.row)]), [[28, 36], [34, 44], [40, 52]]);
  assert.deepEqual(all.map((t) => (px(t.row) - px(t.control)) / 2), [4, 5, 6]);
});

test("density defaults: compact is small, regular and airy are regular (C-071)", () => {
  const d = tokens.product.density;
  assert.deepEqual([d.compact.controlSize, d.regular.controlSize, d.airy.controlSize], ["small", "regular", "regular"]);
  for (const id of Object.keys(d)) assert.ok(css.includes(`[data-density="${id}"]:not([data-control-size], [data-control-size] *) {`), id);
  const rule = (sel) => css.slice(css.indexOf(sel)).split("}")[0];
  assert.match(rule('[data-density="compact"]:not('), /--control-tier: 28px;\n  --row-tier: 36px;/);
  assert.match(rule('[data-density="airy"]:not('), /--control-tier: initial;[^}]*--semi-spacing-control: var\(--semi-shape-spacing-control\);/);
});

test("every tier is max(tier, touch target): the control, field and row tokens are raised on touch", () => {
  const raises = tokens.product.textSize.$target.raises;
  for (const k of ["spacing-control", "spacing-field", "spacing-row"]) assert.ok(raises.includes(k), k);
  // the fixed sm / lg sizes are not raised: a button gets the floor from BTN_HIT, and `hit: false` keeps it small (#192)
  for (const k of ["spacing-control-sm", "spacing-control-lg"]) assert.ok(!raises.includes(k), k);
  for (const id of Object.keys(tiers)) {
    const body = css.slice(css.indexOf(`[data-control-size="${id}"] {`)).split("}")[0];
    assert.match(body, /--spacing-row: max\(var\(--semi-spacing-row\), var\(--semi-touch-target, 0rem\)\);/, id);
    assert.match(body, /--spacing-control: max\(var\(--semi-spacing-control\), var\(--semi-touch-target, 0rem\)\);/, id);
  }
});

test("the shape tokens stay plain px (the Design Lab edits them); the CSS reads the tier variable first; sm / lg are fixed", () => {
  const s = tokens.shape;
  assert.deepEqual(["spacing-control", "spacing-field", "spacing-row", "spacing-control-sm", "spacing-control-lg"].map((k) => s[k].value), ["34px", "34px", "44px", "28px", "40px"]);
  for (const [k, v] of [["spacing-control", "var(--control-tier, 34px)"], ["spacing-field", "var(--control-tier, 34px)"], ["spacing-row", "var(--row-tier, 44px)"]]) assert.ok(css.includes(`--semi-${k}: ${v};`), k);
});

test("a small region never shrinks typed text (iOS zoom), and only it pads a cell 4px", () => {
  const rule = (sel) => css.slice(css.indexOf(sel)).split("}")[0];
  assert.doesNotMatch(rule('[data-control-size="small"][data-control-size] {'), /--text-input/);
  assert.match(rule('[data-control-size="small"] {'), /--semi-cell-pad: 4px;/);
  for (const id of ["regular", "large"]) assert.match(rule(`[data-control-size="${id}"] {`), /--semi-cell-pad: initial;/);
});
