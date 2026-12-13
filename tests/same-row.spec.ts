// ds#380: from 640px the search and the filters slot of a StickyContextBar are one row, the search only as wide as it
// needs; below 640px they stack. The stuck bar keeps the one row.
import { expect, test, type Page } from "@playwright/test";

async function geometry(page: Page, sel: string) {
  return page.evaluate((s) => {
    const bar = document.querySelector<HTMLElement>("[data-sticky-bar]")!;
    const kids = [...bar.children].filter((c) => (c as HTMLElement).offsetParent !== null || getComputedStyle(c).position === "fixed") as HTMLElement[];
    const r = (e: Element) => e.getBoundingClientRect();
    const pill = bar.querySelector<HTMLElement>("[data-field-frame]")!;
    const rest = kids.filter((k) => !k.contains(pill));
    return { bar: r(bar).width, pill: { x: r(pill).x, w: r(pill).width, mid: r(pill).y + r(pill).height / 2 }, rest: rest.map((k) => ({ x: r(k).x, w: r(k).width, mid: r(k).y + r(k).height / 2 })), sel: s };
  }, sel);
}

const TARGETS = [
  { name: "docs page /icons/ (search + a select)", url: "/icons/" },
  { name: "list page (search + filter chips)", url: "/demo/sticky-list/" },
];

for (const t of TARGETS) {
  for (const width of [1440, 1024, 640]) {
    test(`${t.name}: one row at ${width}px, the search only as wide as it needs`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(t.url);
      await page.locator("[data-sticky-bar] [data-field-frame]").waitFor();
      const g = await geometry(page, t.url);
      expect(g.rest.length).toBeGreaterThan(0);
      expect(g.pill.w).toBeLessThanOrEqual(21 * 16); // 20rem plus the border
      expect(g.pill.w).toBeGreaterThanOrEqual(14 * 16 - 1);
      for (const k of g.rest) {
        expect(k.x).toBeGreaterThan(g.pill.x + g.pill.w - 1); // beside the search, not under it
        expect(Math.abs(k.mid - g.pill.mid)).toBeLessThan(6); // centred on the same row
      }
    });
  }
  test(`${t.name}: stacked at 639px`, async ({ page }) => {
    await page.setViewportSize({ width: 639, height: 900 });
    await page.goto(t.url);
    await page.locator("[data-sticky-bar] [data-field-frame]").waitFor();
    const g = await geometry(page, t.url);
    for (const k of g.rest) expect(k.mid).toBeGreaterThan(g.pill.mid + 10);
    expect(g.pill.w).toBeGreaterThan(g.bar * 0.8); // the pill takes the width
  });
}

test("the stuck bar keeps the one row", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 600 });
  await page.goto("/demo/sticky-list/");
  const bar = page.locator("[data-sticky-bar]");
  const before = await bar.evaluate((b) => b.getBoundingClientRect().height);
  await page.locator("[data-sticky-bar] input[type=search], [data-sticky-bar] input").first().focus();
  await expect(bar).toHaveAttribute("data-stuck", "");
  const after = await bar.evaluate((b) => b.getBoundingClientRect().height);
  expect(Math.abs(after - before)).toBeLessThan(2);
});
