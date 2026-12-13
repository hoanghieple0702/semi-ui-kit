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
  assert.deepEqual(Object.fromEntries(Object.entries(tiers).map(([k, t]) => [k, [px(t.control), px(t.row)]])), { small: [28, 36], regular: [34, 44], large: [40, 52] });
  assert.deepEqual(Object.values(tiers).map((t) => (px(t.row) - px(t.control)) / 2), [4, 5, 6]);
});

test("density defaults: compact is small, regular and airy are regular (C-071)", () => {
  const d = tokens.product.density;
  assert.deepEqual([d.compact.controlSize, d.regular.controlSize, d.airy.controlSize], ["small", "regular", "regular"]);
  for (const id of Object.keys(d)) assert.ok(css.includes(`[data-density="${id}"]:not([data-control-size], [data-control-size] *) {`), id);
  const rule = (sel) => css.slice(css.indexOf(sel)).split("}")[0];
  assert.match(rule('[data-density="compact"]:not('), /--control-tier: 28px;\n  --row-tier: 36px;/);
  assert.match(rule('[data-density="airy"]:not('), /--control-tier: 34px;/);
});

test("every tier is max(tier, touch target): the control, field and row tokens are raised on touch", () => {
  const raises = tokens.product.textSize.$target.raises;
  for (const k of ["spacing-control", "spacing-field", "spacing-row", "spacing-control-sm", "spacing-control-lg"]) assert.ok(raises.includes(k), k);
  for (const id of Object.keys(tiers)) {
    const body = css.slice(css.indexOf(`[data-control-size="${id}"] {`)).split("}")[0];
    assert.match(body, /--spacing-row: max\(var\(--semi-spacing-row\), var\(--semi-touch-target, 0rem\)\);/, id);
    assert.match(body, /--spacing-control: max\(var\(--semi-spacing-control\), var\(--semi-touch-target, 0rem\)\);/, id);
  }
});

test("the tokens read the tier variable and default to regular; sm / lg are fixed px", () => {
  const s = tokens.shape;
  assert.equal(s["spacing-control"].value, "var(--control-tier, 34px)");
  assert.equal(s["spacing-field"].value, "var(--control-tier, 34px)");
  assert.equal(s["spacing-row"].value, "var(--row-tier, 44px)");
  assert.deepEqual([s["spacing-control-sm"].value, s["spacing-control-lg"].value], ["28px", "40px"]);
});

test("a small region never shrinks typed text (iOS zoom), and only it pads a cell 4px", () => {
  const rule = (sel) => css.slice(css.indexOf(sel)).split("}")[0];
  assert.doesNotMatch(rule('[data-control-size="small"][data-control-size] {'), /--text-input/);
  assert.match(rule('[data-control-size="small"] {'), /--semi-cell-pad: 4px;/);
  for (const id of ["regular", "large"]) assert.match(rule(`[data-control-size="${id}"] {`), /--semi-cell-pad: initial;/);
});
