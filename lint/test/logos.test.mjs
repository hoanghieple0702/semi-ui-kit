import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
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
