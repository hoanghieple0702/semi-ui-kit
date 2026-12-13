// ds#380: from 1024px the search (16rem) and the filters slot of a StickyContextBar are one row when the slot fits;
// a slot that does not fit drops to its own row and the search fills the first; below 1024px they stack.
import { expect, test, type Page } from "@playwright/test";

const BAR = "[data-sticky-bar]";

async function geometry(page: Page, scope = "") {
  await page.locator(`${scope} ${BAR} [data-field-frame]`.trim()).waitFor();
  return page.evaluate((sel) => {
    const bar = document.querySelector<HTMLElement>(sel)!;
    const box = (e: Element) => {
      const r = e.getBoundingClientRect();
      return { x: r.x, y: r.y, w: r.width, right: r.right, bottom: r.bottom, mid: r.y + r.height / 2 };
    };
    const kids = [...bar.children].filter((c) => c.getClientRects().length > 0);
    // controls outside a horizontal scroller of the bar: none may pass the bar's right edge (the docs preview around
    // the bar scrolls too, and does not count)
    const controls = [...bar.querySelectorAll("button, input")].filter((e) => {
      const scroller = e.closest(".overflow-x-auto");
      return e.getClientRects().length > 0 && !(scroller && bar.contains(scroller));
    });
    const css = getComputedStyle(bar);
    return {
      bar: box(bar),
      inner: bar.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight),
      scrolls: bar.scrollWidth - bar.clientWidth,
      pill: box(bar.querySelector("[data-field-frame]")!),
      first: box(kids[0]),
      rest: kids.slice(1).map(box),
      chips: [...bar.querySelectorAll("[data-filter-chips]")].filter((e) => e.getClientRects().length > 0).map((e) => e.getBoundingClientRect().width),
      controls: controls.length,
      maxRight: Math.max(...controls.map((e) => e.getBoundingClientRect().right)),
    };
  }, `${scope} ${BAR}`.trim());
}

type Geometry = Awaited<ReturnType<typeof geometry>>;

function expectOneRow(g: Geometry) {
  expect(g.rest.length).toBeGreaterThan(0);
  expect(Math.abs(g.first.w - 16 * 16)).toBeLessThan(2);
  for (const k of g.rest) {
    expect(k.x).toBeGreaterThan(g.first.right - 1); // beside the search, not under it
    expect(Math.abs(k.mid - g.first.mid)).toBeLessThan(6);
  }
}

function expectStacked(g: Geometry) {
  expect(g.rest.length).toBeGreaterThan(0);
  for (const k of g.rest) expect(k.y).toBeGreaterThan(g.first.bottom - 1);
  expect(g.first.w).toBeGreaterThan(g.inner - 2); // the search fills its row
}

function expectInside(g: Geometry) {
  expect(g.controls).toBeGreaterThan(0);
  expect(g.scrolls).toBeLessThanOrEqual(0);
  expect(g.maxRight).toBeLessThanOrEqual(g.bar.right + 1);
  for (const w of g.chips) expect(w).toBeGreaterThan(0);
}

async function open(page: Page, url: string, width: number, height = 900) {
  await page.setViewportSize({ width, height });
  await page.goto(url);
}

for (const url of ["/icons/", "/demo/sticky-list/"]) {
  for (const width of [1440, 1280, 1024]) {
    test(`${url}: one row at ${width}px, the search 16rem`, async ({ page }) => {
      await open(page, url, width);
      const g = await geometry(page);
      expectOneRow(g);
      expectInside(g);
      for (const w of g.chips) expect(w).toBeGreaterThanOrEqual(10 * 16 - 1);
    });
  }
  test(`${url}: stacked at 1023px`, async ({ page }) => {
    await open(page, url, 1023);
    expectStacked(await geometry(page));
  });
}

// the list-page example (views, sort, Chọn, view switch) in its docs preview: a bar narrower than its slot needs
for (const width of [1024, 1280, 1440]) {
  test(`list-page example at ${width}px: nothing passes the bar, the chips keep a width`, async ({ page }) => {
    await open(page, "/components/list-page/", width);
    const scope = '[data-example="list-page/page"]';
    await page.locator(`${scope} ${BAR}`).scrollIntoViewIfNeeded();
    const g = await geometry(page, scope);
    expect(g.chips.length).toBe(1);
    expectInside(g);
    if (width === 1024) expectStacked(g);
  });
}

test("entering selection mode keeps the one row", async ({ page }) => {
  await open(page, "/demo/sticky-list/", 1024);
  const before = await geometry(page);
  await page.locator(BAR).getByRole("button", { name: "Chọn", exact: true }).click();
  await expect(page.locator(`${BAR} [data-selection-bar]`)).toBeVisible();
  const after = await geometry(page);
  expectOneRow(after);
  expectInside(after);
  expect(Math.abs(after.bar.bottom - before.bar.bottom)).toBeLessThan(2);
});

// the wrap decision is a width of the bar: at any width, selection mode and the sort picked keep its height. The sweeps
// cross both thresholds (FilterChipRow reserves 30rem, 46rem with page views)
for (const t of [
  { url: "/demo/sticky-list/", scope: "", sorts: ["Giá trị cao", "Khách A-Z", "Mã tăng dần"], widths: [730, 750, 760, 770, 780, 800] },
  { url: "/components/list-page/", scope: '[data-example="list-page/page"]', sorts: ["Giá trị cao", "Tên khách", "Mới nhất"], widths: [960, 990, 1010, 1020, 1030, 1040, 1060] },
]) {
  for (const size of ["regular", "small"]) test(`${t.url}, ${size} controls: near the threshold selection mode and sort keep the bar's height`, async ({ page }) => {
    await open(page, t.url, 1440);
    await page.evaluate((s) => document.documentElement.setAttribute("data-control-size", s), size);
    const bar = page.locator(`${t.scope} ${BAR}`.trim());
    await bar.locator("[data-field-frame]").waitFor();
    const height = async () => (await bar.boundingBox())!.height;
    const seen = new Set<number>();
    for (const width of t.widths) {
      await bar.evaluate((el, w) => ((el as HTMLElement).style.width = `${w}px`), width);
      const before = await height();
      seen.add(Math.round(before));
      for (const name of t.sorts) {
        await bar.getByRole("button", { name: /^(Sắp xếp|Sort)/ }).click();
        await page.getByRole("menuitemradio", { name }).click();
        expect(await height(), `${width}px, sort ${name}`).toBe(before);
      }
      await bar.getByRole("button", { name: "Chọn", exact: true }).click();
      await expect(bar.locator('[data-semi="FilterChipRow"] [data-selection-bar]')).toBeVisible();
      expect(await height(), `${width}px, selection mode`).toBe(before);
      const row = page.locator(`${t.scope} tbody`.trim()).getByRole("checkbox").first();
      await row.check({ force: true });
      expect(await height(), `${width}px, one row ticked`).toBe(before);
      expectInside(await geometry(page, t.scope));
      await row.uncheck({ force: true });
      await bar.locator('[data-semi="FilterChipRow"]').getByRole("button", { name: "Xong", exact: true }).click();
    }
    expect(seen.size).toBe(2); // one row and two were both measured
  });
}

// content wider than the reserve (long labels) takes its own row: the chips never go under 10rem and nothing is cut (#401)
test("long bulk and sort labels near the threshold: the chips keep 10rem, nothing passes the bar", async ({ page }) => {
  await open(page, "/demo/sticky-list/", 1440);
  const bar = page.locator(BAR);
  await bar.locator("[data-field-frame]").waitFor();
  await bar.getByRole("button", { name: "Chọn", exact: true }).click();
  const selection = bar.locator("[data-selection-bar]");
  await expect(selection).toBeVisible();
  // as long as an app's own bulk labels
  await selection.evaluate((el) => {
    const button = el.querySelector("button")!;
    button.append(" và báo cho khách hàng");
  });
  const stacked = new Set<boolean>();
  for (const width of [760, 900, 1000, 1100, 1200, 1300]) {
    await bar.evaluate((el, w) => ((el as HTMLElement).style.width = `${w}px`), width);
    const g = await geometry(page);
    expectInside(g);
    for (const w of g.chips) expect(w, `${width}px`).toBeGreaterThanOrEqual(10 * 16 - 1);
    stacked.add(g.rest[0].y > g.first.bottom - 1);
  }
  expect(stacked.size).toBe(2); // both layouts measured
});

test("the stuck bar keeps the one row: the search and the slot keep their place", async ({ page }) => {
  await open(page, "/demo/sticky-list/", 1280, 600);
  const before = await geometry(page);
  await page.locator(`${BAR} input`).first().focus();
  await expect(page.locator(BAR)).toHaveAttribute("data-stuck", "");
  await page.waitForTimeout(500); // the 250ms pin settles
  const after = await geometry(page);
  for (const g of [before, after]) expectOneRow(g);
  expect(Math.abs(after.first.x - before.first.x)).toBeLessThan(2);
  expect(Math.abs(after.rest[0].x - before.rest[0].x)).toBeLessThan(2);
});

test("stuck without focus: the actions share the search's 16rem, the filters do not move", async ({ page }) => {
  await open(page, "/demo/sticky-list/", 1280, 600);
  const before = await geometry(page);
  await page.locator(`${BAR} input`).first().focus();
  await expect(page.locator(BAR)).toHaveAttribute("data-stuck", "");
  await page.locator(`${BAR} input`).first().blur();
  const actions = page.locator(BAR).getByRole("button", { name: /thao tác|actions/i });
  await expect(actions).toBeVisible();
  await page.waitForTimeout(500);
  const g = await geometry(page);
  expectOneRow(g);
  expectInside(g);
  const button = (await actions.boundingBox())!;
  expect(g.pill.w).toBeLessThan(before.pill.w - button.width);
  expect(button.x).toBeGreaterThan(g.pill.right - 1);
  expect(button.x + button.width).toBeLessThanOrEqual(g.first.right + 1);
  expect(Math.abs(g.rest[0].x - before.rest[0].x)).toBeLessThan(2);
});

test("a search whose slot is hidden fills the whole row, without a resize", async ({ page }) => {
  await open(page, "/demo/sticky-list/", 1280, 700);
  await geometry(page);
  await page.evaluate((sel) => {
    for (const c of [...document.querySelector(sel)!.children].slice(1)) (c as HTMLElement).style.display = "none";
  }, BAR);
  const g = await geometry(page);
  expect(g.first.w).toBeGreaterThan(g.inner - 2);
});

for (const width of [820, 768, 390, 320]) {
  test(`list page at ${width}px: stacked, the search fills the row`, async ({ page }) => {
    await open(page, "/demo/sticky-list/", width);
    const g = await geometry(page);
    expect(g.pill.w).toBeGreaterThan(g.bar.w * 0.8);
  });
}
