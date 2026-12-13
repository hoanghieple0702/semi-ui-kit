import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { svgProblem } from "../../scripts/svg-check.mjs";
import { warnHits } from "../semi-lint.mjs";
import { addLogos, logos, searchLogos, usedLogos } from "../../cli/logos.mjs";

const read = (p) => readFileSync(new URL(`../../logos/${p}`, import.meta.url), "utf8");
const has = (p) => existsSync(new URL(`../../logos/${p}`, import.meta.url));

test("every logo of the data has its file, its place in the index, and no file is left over", () => {
  const index = JSON.parse(read("index.json"));
  const all = logos();
  assert.equal(new Set(all.map((l) => l.id)).size, all.length);
  const files = [
    ...index.bankSvg.map((id) => `banks/${id}.svg`),
    ...index.bankWebp.map((id) => `banks/${id}.webp`),
    ...index.brand.map((id) => `brands/${id}.webp`),
    ...index.tech.map((id) => `tech/${id}.svg`),
    ...index.dark.map((id) => `tech/${id}-dark.svg`),
  ];
  for (const f of files) assert.ok(has(f), f);
  assert.equal(files.length, ["banks", "brands", "tech"].reduce((n, d) => n + readdirSync(new URL(`../../logos/${d}`, import.meta.url)).length, 0));
  assert.equal(index.bankSvg.length + index.bankWebp.length + index.brand.length + index.tech.length, all.length);
});

test("search finds a logo by name, spelling, statement line and id", () => {
  assert.equal(searchLogos("Vietcombank")[0].id, "vcb");
  assert.equal(searchLogos("momo")[0].id, "momo");
  assert.equal(searchLogos("MB", { kind: "bank" })[0].id, "mbb");
  assert.equal(searchLogos("CIRCLE K 0123 HCM")[0].id, "circle-k");
  assert.equal(searchLogos("react", { kind: "tech" })[0].id, "react");
  assert.deepEqual(searchLogos("zzzz-nothing"), []);
});

test("add copies the files (dark version too) and reports unknown ids; --used reads the app's code", () => {
  const dir = mkdtempSync(join(tmpdir(), "semi-logos-"));
  try {
    mkdirSync(join(dir, "app"));
    writeFileSync(join(dir, "app/page.tsx"), 'import { Logo, logoSrc } from "@semi/ui/logos";\n<Logo size="sm" name="vcb" />; <Logo name={"momo"} />; logoSrc("react");\n');
    writeFileSync(join(dir, "app/other.tsx"), '<Logo name="not-ours" />;\n');
    assert.deepEqual(usedLogos(dir), ["momo", "react", "vcb"]);
    const out = join(dir, "public/logos");
    assert.deepEqual(addLogos(["vcb", "nope"], out), { added: ["vcb"], unknown: ["nope"] });
    const dark = JSON.parse(read("index.json")).dark[0];
    addLogos([dark], out);
    assert.deepEqual(readdirSync(out).sort(), [`${dark}-dark.svg`, `${dark}.svg`, "vcb.svg"].sort());
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("logo-hotlink: a logo service's image URL warns; a link to the site and <Logo> do not", () => {
  const rules = (code) => warnHits(code).map(([r]) => r).filter((r) => r === "logo-hotlink");
  for (const code of [`const A = "https://logo.clearbit.com/momo.vn";`, `<img src="https://api.vietqr.io/img/VCB.png" alt="" />;`, `const A = "https://cdn.jsdelivr.net/npm/vnlogos@0.8.0/logos/banks/vcb.svg";`])
    assert.deepEqual(rules(code), ["logo-hotlink"], code);
  for (const code of [`const A = "https://vnlogos.com/logo/vcb/";`, `const A = "https://img.vietqr.io/image/970436-1-compact.png";`, `<Logo name="vcb" />;`])
    assert.deepEqual(rules(code), [], code);
});

test("every logo SVG is plain drawing, and the check refuses what could run or load something", () => {
  for (const dir of ["banks", "tech"])
    for (const f of readdirSync(new URL(`../../logos/${dir}`, import.meta.url)))
      if (f.endsWith(".svg")) assert.equal(svgProblem(read(`${dir}/${f}`)), null, f);
  for (const bad of ["<script/>", "<foreignObject/>", "<iframe/>", "<object/>", '<animate attributeName="href" to="javascript:x()"/>', '<use href = "https://x.test/a.svg#a"/>', '<use xlink:href ="https://x.test/a.svg#a"/>', '<style>@import "https://x.test/a.css";</style>', '<path style="fill:url(https://x.test/a)"/>', '<path onload ="x()"/>', "<x:script/>"])
    assert.ok(svgProblem(`<svg>${bad}</svg>`), bad);
});
