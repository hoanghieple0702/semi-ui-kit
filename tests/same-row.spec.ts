// ds#380: from 1024px the search and the filters slot of a StickyContextBar are one row, the search only as wide as it
// needs; below 1024px they stack. The stuck bar keeps the one row.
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
  for (const width of [1440, 1280, 1024]) {
    test(`${t.name}: one row at ${width}px, the search only as wide as it needs`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(t.url);
      await page.locator("[data-sticky-bar] [data-field-frame]").waitFor();
      const g = await geometry(page, t.url);
      expect(g.rest.length).toBeGreaterThan(0);
      expect(g.pill.w).toBeLessThanOrEqual(17 * 16); // 16rem plus the border
      expect(g.pill.w).toBeGreaterThanOrEqual(12 * 16 - 1);
      for (const k of g.rest) {
        expect(k.x).toBeGreaterThan(g.pill.x + g.pill.w - 1); // beside the search, not under it
        expect(Math.abs(k.mid - g.pill.mid)).toBeLessThan(6); // centred on the same row
      }
    });
  }
  test(`${t.name}: stacked at 1023px`, async ({ page }) => {
    await page.setViewportSize({ width: 1023, height: 900 });
    await page.goto(t.url);
    await page.locator("[data-sticky-bar] [data-field-frame]").waitFor();
    const g = await geometry(page, t.url);
    for (const k of g.rest) expect(k.mid).toBeGreaterThan(g.pill.mid + 10);
    expect(g.pill.w).toBeGreaterThan(g.bar * 0.8); // the pill takes the width
  });
}

test("the stuck bar keeps the one row: the search and the slot keep their place", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 600 });
  await page.goto("/demo/sticky-list/");
  await page.locator("[data-sticky-bar] [data-field-frame]").waitFor();
  const before = await geometry(page, "");
  await page.locator("[data-sticky-bar] input").first().focus();
  await expect(page.locator("[data-sticky-bar]")).toHaveAttribute("data-stuck", "");
  await page.waitForTimeout(500); // the 250ms pin settles
  const after = await geometry(page, "");
  for (const g of [before, after]) {
    expect(Math.abs(g.rest[0].mid - g.pill.mid)).toBeLessThan(6); // still one row
    expect(g.rest[0].x).toBeGreaterThan(g.pill.x + g.pill.w - 1);
  }
  expect(Math.abs(after.pill.x - before.pill.x)).toBeLessThan(2);
  expect(Math.abs(after.rest[0].x - before.rest[0].x)).toBeLessThan(2);
  expect(Math.abs(after.pill.w - before.pill.w)).toBeLessThan(2);
});

test("a search whose slot is hidden at this width keeps the whole row", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 700 });
  await page.goto("/demo/sticky-list/");
  await page.locator("[data-sticky-bar] [data-field-frame]").waitFor();
  await page.evaluate(() => {
    const bar = document.querySelector("[data-sticky-bar]")!;
    for (const c of [...bar.children].slice(1)) (c as HTMLElement).style.display = "none";
  });
  const bar = page.locator("[data-sticky-bar]");
  await expect(bar).toHaveAttribute("data-solo", "", { timeout: 3000 }).catch(() => {});
  // the observer reacts to a size change, not to a style: nudge the width
  await page.setViewportSize({ width: 1281, height: 700 });
  await expect(bar).toHaveAttribute("data-solo", "");
  const g = await geometry(page, "");
  expect(g.pill.w).toBeGreaterThan(g.bar * 0.8);
});

for (const width of [820, 768, 390, 320]) {
  test(`list page at ${width}px: ${width >= 1024 ? "one row" : "stacked"}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/demo/sticky-list/");
    await page.locator("[data-sticky-bar] [data-field-frame]").waitFor();
    const g = await geometry(page, "");
    if (width >= 1024) expect(g.pill.w).toBeLessThanOrEqual(17 * 16);
    else expect(g.pill.w).toBeGreaterThan(g.bar * 0.8);
  });
}
