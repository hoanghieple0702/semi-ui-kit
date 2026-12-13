// Control size tiers (#383): the rendered sizes of regions, table rows, popups and the touch floor.
// tests/prerender-app/app/control-size.
import { expect, test, type Browser, type Page } from "@playwright/test";
import { PRERENDER_PORT } from "../playwright.config";

const URL = `http://127.0.0.1:${PRERENDER_PORT}/control-size`;

async function open(browser: Browser, width: number, touch = false) {
  const page = await browser.newPage({ viewport: { width, height: 900 }, hasTouch: touch, isMobile: touch });
  await page.goto(URL);
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
  return page;
}
const html = (page: Page, attrs: Record<string, string>) =>
  page.evaluate(async (attrs) => {
    for (const k of ["data-density", "data-control-size", "data-text-size"]) document.documentElement.removeAttribute(k);
    for (const [k, v] of Object.entries(attrs)) document.documentElement.setAttribute(k, v);
    for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
  }, attrs);
/** [field, button, sm, lg, segmented, segment] heights and the text size of a bar. */
const bar = (page: Page, id: string) =>
  page.getByTestId(id).evaluate((el) => {
    const h = (s: string) => Math.round(el.querySelector(s)!.getBoundingClientRect().height);
    return {
      sizes: [h("input"), h(":scope > button:nth-of-type(1)"), h(":scope > button:nth-of-type(2)"), h(":scope > button:nth-of-type(3)"), h('[role="radiogroup"]'), h('[role="radio"]')],
      text: getComputedStyle(el.querySelector(":scope > span.text-ui")!).fontSize,
      typed: getComputedStyle(el.querySelector("input")!).fontSize,
    };
  });
const rows = (page: Page, id: string) =>
  page.getByTestId(id).locator("tbody tr").evaluateAll((trs) => trs.map((r) => Math.round(r.getBoundingClientRect().height)));
const height = async (page: Page, sel: string) => Math.round((await page.locator(sel).first().boundingBox())!.height);
const font = (page: Page, sel: string) => page.locator(sel).first().evaluate((el) => getComputedStyle(el).fontSize);

test("mouse: each region takes its tier, sm and lg are fixed, a small row with a row action is 36px", async ({ browser }) => {
  const page = await open(browser, 1280);
  await html(page, {});
  expect((await bar(page, "unset")).sizes).toEqual([34, 34, 28, 40, 34, 28]);
  expect((await bar(page, "small")).sizes).toEqual([28, 28, 28, 40, 28, 22]);
  expect((await bar(page, "regular")).sizes).toEqual([34, 34, 28, 40, 34, 28]);
  expect((await bar(page, "large")).sizes).toEqual([40, 40, 28, 40, 40, 34]);
  expect(await rows(page, "table-small")).toEqual([36, 36]);
  expect(await rows(page, "table-regular")).toEqual([44, 44]);
  expect(await rows(page, "table-large")).toEqual([52, 52]);
  // the app's own taller height on a cell still wins
  expect(await rows(page, "own")).toEqual([48]);

  // text: a small region reads text-control; a regular one inside it reads the product's text again
  const base = (await bar(page, "regular")).text;
  expect((await bar(page, "small")).text).not.toBe(base);
  expect((await bar(page, "small-regular")).text).toBe(base);

  // compact: the default tier is small, an explicit size (also an ancestor's) wins
  await html(page, { "data-density": "compact" });
  expect((await bar(page, "unset")).sizes.slice(0, 2)).toEqual([28, 28]);
  expect((await bar(page, "regular")).sizes.slice(0, 2)).toEqual([34, 34]);
  expect((await bar(page, "regular-compact")).sizes.slice(0, 2)).toEqual([34, 34]);

  // the small product default on <html>, also with compact: the same text as a small region
  for (const attrs of [{ "data-control-size": "small" }, { "data-control-size": "small", "data-density": "compact" }] as Record<string, string>[]) {
    await html(page, attrs);
    const s = await bar(page, "unset");
    expect(s.sizes.slice(0, 2), JSON.stringify(attrs)).toEqual([28, 28]);
    expect(s.text, JSON.stringify(attrs)).toBe((await bar(page, "small")).text);
  }
  await page.close();
});

test("mini and pill buttons are 24px and the table head 36px under every density (#406)", async ({ browser }) => {
  const page = await open(browser, 1280);
  for (const attrs of [{}, { "data-density": "compact" }, { "data-density": "airy" }] as Record<string, string>[]) {
    await html(page, attrs);
    const mini = await page.getByTestId("mini").locator("button").evaluateAll((els) => els.map((e) => [e.getBoundingClientRect().width, e.getBoundingClientRect().height].map(Math.round)));
    expect(mini.map((m) => m[1]), JSON.stringify(attrs)).toEqual([24, 24, 24]);
    expect(mini[2][0], JSON.stringify(attrs)).toBe(24); // the icon-only one is square
    expect(await height(page, '[data-testid="table-small"] thead th'), JSON.stringify(attrs)).toBe(36);
  }
  await page.close();
});

for (const attrs of [{}, { "data-density": "compact" }, { "data-control-size": "small" }] as Record<string, string>[])
  test(`popups and dialogs stay regular, from a small region and under ${JSON.stringify(attrs)}`, async ({ browser }) => {
    const page = await open(browser, 1280);
    await html(page, attrs);
    const base = (await bar(page, "regular")).text;
    const region = page.getByTestId("popups");

    await region.getByRole("button", { name: "Việc khác" }).click();
    expect(await height(page, '[role="menuitem"]')).toBe(34);
    expect(await font(page, '[role="menuitem"]')).toBe(base);
    await page.keyboard.press("Escape");

    await region.getByRole("button", { name: "Chọn" }).click();
    await expect(page.locator('[role="listbox"][data-control-size="regular"]')).toBeVisible();
    expect(await font(page, '[role="option"]')).toBe(base);
    await page.keyboard.press("Escape");

    await region.getByRole("button", { name: "Mở hộp" }).click();
    const dialog = page.getByRole("dialog", { name: "Hộp" });
    await expect(dialog).toBeVisible();
    expect(await height(page, '[data-semi="Modal"] button:text("Xong")')).toBe(34);
    expect(await font(page, '[data-semi="Modal"] span.text-ui')).toBe(base);
    await page.close();
  });

test("body-mounted dialogs pin regular under a small product default", async ({ browser }) => {
  const page = await open(browser, 1280);
  await html(page, { "data-control-size": "small" });
  for (const name of ["ConfirmHost", "TaskHost", "ChatPanel", "FilterPanel", "DetailOverlay"]) {
    await page.getByTestId("dialogs").getByRole("button", { name }).click();
    const layer = page.locator(`[data-semi="${name}"]`).first(); // ChatPanel: the body wrapper, then the panel
    await expect(layer, name).toHaveAttribute("data-control-size", "regular");
    expect(await layer.evaluate((el) => getComputedStyle(el).getPropertyValue("--control-tier")), name).toBe("");
    await page.reload();
    await page.waitForLoadState("networkidle");
    await html(page, { "data-control-size": "small" });
  }
  // the phone nav of AppShell
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto(URL.replace("/control-size", "/shell/a"));
  await page.waitForLoadState("networkidle");
  await page.locator("header").getByRole("button", { name: "Mở menu" }).click();
  await expect(page.getByRole("dialog").filter({ has: page.locator("[data-semi-nav-footer], nav") })).toHaveAttribute("data-control-size", "regular");
  await page.close();
});

test("phone: every tier is 44px, rows too, and typed text stays at least 16px", async ({ browser }) => {
  const page = await open(browser, 375, true);
  for (const attrs of [{}, { "data-density": "compact" }] as Record<string, string>[]) {
    await html(page, attrs);
    for (const id of ["small", "regular", "large"]) {
      const b = await bar(page, id);
      for (const h of b.sizes.slice(0, 4)) expect.soft(h, `${id} ${b.sizes}`).toBe(44);
      expect.soft(b.sizes[5], `${id} segment`).toBe(44);
      expect.soft(parseFloat(b.typed), `${id} typed text`).toBeGreaterThanOrEqual(16);
      for (const h of await rows(page, `table-${id}`)) expect.soft(h, `table-${id}`).toBeGreaterThanOrEqual(44);
    }
  }
  await page.close();
});
