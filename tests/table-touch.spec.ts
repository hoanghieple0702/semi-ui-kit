// Table rows reach the touch target under a text size (#279); a sortable header's text is in the middle of its cell
// (#280). tests/prerender-app/app/table-touch, and the DataTable docs page (Semi's own font) for the header text.
import { expect, test, type Page } from "@playwright/test";
import { densityAudit } from "../lint/density.mjs";
import { PRERENDER_PORT } from "../playwright.config";
import { classCss } from "./text-sizes";

const URL = `http://127.0.0.1:${PRERENDER_PORT}/table-touch`;
// "legacy": the opt-out on <html> (v1.4.0 / 1.5.0 rows); "": nothing set, dense since #287
const SIZES = ["legacy", "", "dense", "standard"];
/** Rows are the control size tier (#383): 44px, 36 where compact density picks the small tier; no longer times the density unit. */
const ROWS: Record<string, number> = { "": 44, regular: 44, compact: 36, airy: 44 };
/** An app's own h-* still scales with the density unit. */
const UNIT: Record<string, number> = { "": 4, regular: 4, compact: 3.6, airy: 4.6 };
const VIEWS: [number, boolean][] = [[375, true], [820, true], [1280, true], [375, false], [1280, false]];

async function set(page: Page, size: string, density: string) {
  await page.evaluate(
    async ([size, density]) => {
      const { dataset } = document.documentElement;
      if (size) dataset.textSize = size;
      else delete dataset.textSize;
      if (density) dataset.density = density;
      else delete dataset.density;
      for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
    },
    [size, density],
  );
}
async function open(browser: import("@playwright/test").Browser, [width, touch]: [number, boolean], url: string) {
  const page = await browser.newPage({ viewport: { width, height: 900 }, hasTouch: touch, isMobile: touch });
  await page.goto(url);
  await page.evaluate(() => document.fonts.ready);
  return page;
}
const rowHeights = (page: Page, id: string) =>
  page.getByTestId(id).locator("tbody tr").evaluateAll((rows) => rows.map((r) => r.getBoundingClientRect().height));
const every = async (page: Page, id: string, want: number, at: string) => {
  for (const h of await rowHeights(page, id)) expect.soft(Math.abs(h - want), `${at} ${id}: ${h}px, want ${want}px`).toBeLessThan(0.1);
};

for (const view of VIEWS) {
  const [width, touch] = view;
  test(`table rows at ${width}${touch ? " touch" : ""}: 44px below 640px under a text size (also with nothing set), as with a mouse from there; under the opt-out as in 1.5.0 (#279)`, async ({ browser }) => {
    const page = await open(browser, view, URL);
    for (const size of SIZES)
      for (const [density, px] of Object.entries(ROWS)) {
        await set(page, size, density);
        const at = `${size || "no text size"} ${density || "no density"}`;
        const target = size !== "legacy" && width < 640 ? 44 : 0; // from 640px a touch screen is the desktop (1.12.0)
        const rows = Math.max(px, target);
        for (const id of ["click", "select", "still", "loading", "own"]) await every(page, id, rows, at);
        // The app's own height on the cell: what beat h-11 before still does, taller or shorter; h-10 never did.
        const u = UNIT[density];
        await every(page, "own-h-10", rows, at);
        await every(page, "own-h-12", 12 * u, at);
        await every(page, "own-h-16", 16 * u, at);
        await every(page, "own-h-px", 60, at);
        if (target) await every(page, "own-h-control", 44, at);
        for (const id of ["own-h-auto", "own-important"]) for (const h of await rowHeights(page, id)) expect.soft(h, `${at} ${id}`).toBeLessThan(44);
        const hits = await page.evaluate(densityAudit, { scope: '[data-testid="click"]' });
        expect.soft(hits.filter((h) => h.rule === "tight-row" || h.rule === "tight-box"), at).toEqual([]);
      }
    await page.close();
  });
}

// The row checkbox is not set on the text baseline: a font with another baseline added 1-3px to an airy row (#383).
test("a selectable row stays 44px whatever the font's baseline", async ({ browser }) => {
  const page = await open(browser, [375, false], URL);
  await set(page, "standard", "airy");
  for (const font of ["Times New Roman", "Courier New"]) {
    await page.getByTestId("select").evaluate((el, font) => ((el as HTMLElement).style.fontFamily = font), font);
    await page.getByTestId("select").locator("tbody td").evaluateAll((tds, font) => tds.forEach((td) => ((td as HTMLElement).style.fontFamily = font)), font);
    await every(page, "select", 44, font);
  }
  await page.close();
});

/**
 * Distance of each header text to the top and the bottom of its cell, without the part of the border line inside the
 * cell box: half of it in a collapsed table.
 */
const headers = (page: Page, scope: string) =>
  page.locator(`${scope} thead th[data-col]`).evaluateAll((ths) =>
    ths.map((th) => {
      const range = document.createRange();
      const text = document.createTreeWalker(th, NodeFilter.SHOW_TEXT).nextNode()!;
      range.selectNodeContents(text);
      const t = range.getBoundingClientRect();
      const c = th.getBoundingClientRect();
      const s = getComputedStyle(th);
      const line = parseFloat(s.borderBottomWidth) / (s.borderCollapse === "collapse" ? 2 : 1);
      return { sortable: th.hasAttribute("aria-sort"), text: text.textContent, top: t.top - c.top, bottom: c.bottom - t.bottom - line, height: c.height };
    }),
  );

// 375 touch passes on 1.5.0 too (the button is 44px tall there, so the cell has no baseline gap): it only holds that state.
// The mouse widths are the ones that fail there.
for (const view of [[375, true], [375, false], [1280, false]] as [number, boolean][]) {
  const [width, touch] = view;
  test(`sortable header text at ${width}${touch ? " touch" : ""} is in the middle of its cell, like a plain header's (#280)`, async ({ browser }) => {
    const docs = await open(browser, view, "/components/data-table/");
    const page = await open(browser, view, URL);
    for (const size of SIZES)
      for (const density of Object.keys(ROWS)) {
        const at = `${size || "no text size"} ${density || "no density"}`;
        await set(docs, size, density);
        const found = (await headers(docs, '[data-example="data-table/orders"] [data-density-view]')).filter((h) => h.sortable);
        expect(found.length).toBeGreaterThan(1);
        for (const h of found) expect.soft(Math.abs(h.top - h.bottom), `${at} "${h.text}": ${h.top} / ${h.bottom}`).toBeLessThanOrEqual(1);
        await set(page, size, density);
        const all = await headers(page, '[data-testid="click"]');
        const plain = all.find((h) => !h.sortable)!;
        for (const h of all) expect.soft(Math.abs(h.top - plain.top), `${at} "${h.text}" beside a plain header`).toBeLessThanOrEqual(0.1);
        // The opt-out: 36px in every density (#406), 44px times the density unit where the sort buttons are 44px (no border line since 1.12.0).
        const u = UNIT[density];
        if (size === "legacy") expect.soft(Math.abs(all[0].height - (touch && width < 640 ? 11 * u : 36)), `${at} header ${all[0].height}`).toBeLessThan(0.1);
      }
    await docs.close();
    await page.close();
  });
}

// What text-align does to a sortable header in 1.5.0: the button is inline content of its cell.
test("the sort button follows the text-align of its cell: right to left, and an app's centred header (#280)", async ({ browser }) => {
  const page = await open(browser, [1280, false], URL);
  const edges = () =>
    page.getByTestId("click").locator("thead th[aria-sort]").evaluateAll((ths) =>
      ths.map((th) => {
        const [c, b, s] = [th.getBoundingClientRect(), th.querySelector("button")!.getBoundingClientRect(), getComputedStyle(th)];
        return { col: (th as HTMLElement).dataset.col, left: b.left - c.left - parseFloat(s.paddingLeft), right: c.right - parseFloat(s.paddingRight) - b.right };
      }),
    );
  for (const dir of ["ltr", "rtl"])
    for (const align of ["", "center", "start", "end"]) {
      await page.evaluate(([dir, align]) => {
        document.documentElement.dir = dir;
        for (const th of document.querySelectorAll<HTMLElement>("thead th")) th.style.textAlign = align;
      }, [dir, align]);
      const found = await edges();
      expect(found.map((e) => e.col)).toEqual(["name", "score"]);
      for (const { col, left, right } of found) {
        const at = `${dir} ${align || "own align"} ${col}: ${left} / ${right}`;
        expect(left + right, `${at}: room to move`).toBeGreaterThan(20);
        if (align === "center") expect.soft(Math.abs(left - right), at).toBeLessThan(0.5);
        // TH's own alignment is physical: left, and right for a number
        else if (align ? (align === "start") === (dir === "ltr") : col === "name") expect.soft(Math.abs(left), at).toBeLessThan(0.5);
        else expect.soft(Math.abs(right), at).toBeLessThan(0.5);
      }
    }
  await page.close();
});

// The order Tailwind gives `h-11-touch` decides which of a cell's heights wins: after h-11 (and h-10), before the rest.
for (const entry of ["base", "scoped"] as const)
  test(`h-11-touch comes right after h-11 and before every height that beat it (${entry} entry)`, async ({ browser }) => {
    const all = ["h-10", "h-11", "h-11-touch", "h-12", "h-control"];
    const css = await classCss(process.cwd(), all, entry);
    const at = all.map((c) => css.search(new RegExp(`\\.${c} \\{`)));
    expect(at.every((i) => i >= 0), `${all} at ${at}`).toBe(true);
    expect([...at].sort((a, b) => a - b), `${all} at ${at}`).toEqual(at);

    const page = await browser.newPage({ viewport: { width: 375, height: 900 }, hasTouch: true, isMobile: true });
    const heights = async (html: string) => {
      const cells = ["", "h-10", "h-12", "h-control"].map((own) => `<div class="h-11 h-11-touch ${own}"></div>`).join("");
      await page.setContent(`<!doctype html><html ${html}><head><meta name="viewport" content="width=device-width"><style>${css}</style></head><body>${cells}<div class="h-control"></div></body></html>`);
      return page.locator("body > div").evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().height * 10) / 10));
    };
    const LEGACY = 'data-text-size="legacy"';
    for (const html of [LEGACY, `${LEGACY} data-density="compact"`, 'data-density="compact"', 'data-text-size="dense" data-density="compact"', 'data-text-size="dense" data-density="airy"']) {
      const unit = html.includes("compact") ? 3.6 : html.includes("airy") ? 4.6 : 4;
      // under a text size (nothing set is dense, #287) the touch target; under the opt-out h-11
      const row = Math.round(Math.max(11 * unit, html.includes(LEGACY) ? 0 : 44) * 10) / 10;
      const [own, h10, h12, control, plainControl] = await heights(html);
      expect.soft([own, h10, h12, control], html).toEqual([row, row, Math.round(120 * unit) / 10, plainControl]);
      // else the two heights are the same and the order shows nothing
      if (html === LEGACY) expect(plainControl).not.toBe(row);
    }
    await page.close();
  });
