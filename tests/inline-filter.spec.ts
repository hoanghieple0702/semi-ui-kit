// #385: FilterChipRow `inline` shows one filter's options (at most 10) on the row: segmented or chips, state in the URL,
// keyboard, one row at any width, the usual chip above the limit (tests/prerender-app/app/inline-filter).
import { expect, test, type Page } from "@playwright/test";
import { PRERENDER_PORT } from "../playwright.config";

const URL = `http://127.0.0.1:${PRERENDER_PORT}/inline-filter`;
const row = (page: Page, id: string) => page.getByTestId(id).locator('[data-semi="FilterChipRow"]');
const bar = (page: Page, id: string) => page.getByTestId(id).locator("[data-sticky-bar]");

async function open(page: Page, width = 1280, query = "") {
  await page.setViewportSize({ width, height: 900 });
  await page.goto(URL + query);
  await expect(row(page, "seg").getByRole("radiogroup")).toBeVisible();
}

test("single, up to 5 options: a segmented control; arrows move, Enter picks, one history entry, All clears", async ({ page }) => {
  await open(page);
  const group = row(page, "seg").getByRole("radiogroup", { name: "Trạng thái" });
  const all = group.getByRole("radio", { name: "Tất cả" });
  await expect(all).toHaveAttribute("aria-checked", "true");
  await page.getByTestId("seg").getByRole("searchbox").focus();
  await page.keyboard.press("Tab");
  await expect(all).toBeFocused();
  const entries = await page.evaluate(() => history.length);
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(page).not.toHaveURL(/seg\./); // manual activation: arrows only move
  await expect(group.getByRole("radio", { name: "Đóng gói" })).toBeFocused();
  expect(await group.getByRole("radio", { name: "Đóng gói" }).evaluate((e) => getComputedStyle(e).outlineStyle)).toBe("solid");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\?seg\.seg=packing$/);
  expect(await page.evaluate(() => history.length)).toBe(entries + 1);
  await page.keyboard.press("Home");
  await page.keyboard.press("Space");
  await expect(page).not.toHaveURL(/seg\./);
  await page.goBack();
  await expect(group.getByRole("radio", { name: "Đóng gói" })).toHaveAttribute("aria-checked", "true");
  await row(page, "seg").getByRole("button", { name: "Xoá lọc" }).click();
  await expect(all).toHaveAttribute("aria-checked", "true");
});

test("single, 6 to 10 options: one-of-N chips operated with Space and Enter", async ({ page }) => {
  await open(page);
  const group = row(page, "one").getByRole("group", { name: "Kho", exact: true });
  const chip = (name: string) => group.getByRole("button", { name, exact: true });
  await expect(chip("Tất cả")).toHaveAttribute("aria-pressed", "true");
  await page.getByTestId("one").getByRole("searchbox").focus();
  await page.keyboard.press("Tab");
  await expect(chip("Tất cả")).toBeFocused();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Space");
  await expect(page).toHaveURL(/\?one\.one=v1$/);
  await page.keyboard.press("Tab");
  await expect(chip("Kho 2")).toBeFocused();
  expect(await chip("Kho 2").evaluate((e) => getComputedStyle(e).outlineStyle)).toBe("solid");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\?one\.one=v2$/);
  await expect(chip("Kho 1")).toHaveAttribute("aria-pressed", "false");
  await chip("Tất cả").press("Enter");
  await expect(page).not.toHaveURL(/one\./);
});

test("multi: a toggle chip per option, kept in the options' order in the URL; Xoá lọc resets", async ({ page }) => {
  await open(page);
  const chip = (name: string) => row(page, "multi").getByRole("button", { name, exact: true });
  await chip("Kênh 3").press("Space");
  await chip("Kênh 1").press("Enter");
  await expect(page).toHaveURL(/\?multi\.multi=v1&multi\.multi=v3$/);
  await chip("Kênh 3").press("Enter");
  await expect(page).toHaveURL(/\?multi\.multi=v1$/);
  await chip("Xoá lọc").click();
  await expect(page).not.toHaveURL(/multi\./);
});

test("10 options are inline, 11 keep the usual chip and popover", async ({ page }) => {
  await open(page);
  await expect(row(page, "ten").locator("[aria-pressed]")).toHaveCount(10);
  await expect(row(page, "over").locator("[aria-pressed]")).toHaveCount(0);
  await row(page, "over").getByRole("button", { name: "Vùng" }).click();
  await expect(page.getByRole("dialog", { name: "Vùng" }).getByRole("checkbox")).toHaveCount(11);
});

for (const width of [320, 390, 1024]) {
  test(`one row at ${width}px: no wrap, nothing past the bar, the height holds after a pick`, async ({ page }, info) => {
    await open(page, width);
    const measured: string[] = [];
    for (const id of ["seg", "one", "multi", "ten"]) {
      const m = await row(page, id).evaluate((el) => {
        const scroller = el.querySelector('[role="group"]')!;
        const items = [...scroller.querySelectorAll("button")].filter((b) => b.getClientRects().length > 0);
        const tops = items.map((b) => Math.round(b.getBoundingClientRect().top));
        const bar = el.closest("[data-sticky-bar]")!;
        return {
          row: el.getBoundingClientRect().width,
          height: el.getBoundingClientRect().height,
          view: scroller.clientWidth,
          content: scroller.scrollWidth,
          lines: Math.max(...tops) - Math.min(...tops),
          spill: bar.scrollWidth - bar.clientWidth,
          page: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        };
      });
      measured.push(`${id}: row ${Math.round(m.row)}x${Math.round(m.height)}, choices ${m.content}px in ${m.view}px`);
      expect(m.lines, id).toBeLessThanOrEqual(8); // one line (the Xoá lọc button and segments differ by their insets)
      expect(m.spill, id).toBeLessThanOrEqual(0);
      expect(m.page, id).toBeLessThanOrEqual(0);
    }
    info.annotations.push({ type: "widths", description: measured.join("; ") });
    console.log(`${width}px ${measured.join("; ")}`);
    const height = async (id: string) => (await bar(page, id).boundingBox())!.height;
    for (const [id, name] of [["one", "Kho 8"], ["multi", "Kênh 6"], ["ten", "Ca 10"]]) {
      const before = await height(id);
      await row(page, id).getByRole("button", { name, exact: true }).click();
      await expect(row(page, id).getByRole("button", { name, exact: true })).toHaveAttribute("aria-pressed", "true");
      expect(await height(id), id).toBe(before);
    }
  });
}

test("a shared link scrolls the chosen chip into the row on a phone", async ({ page }) => {
  await open(page, 320, "?one.one=v8");
  const chip = row(page, "one").getByRole("button", { name: "Kho 8", exact: true });
  await expect(chip).toHaveAttribute("aria-pressed", "true");
  await expect
    .poll(() => chip.evaluate((e) => {
      const [c, s] = [e.getBoundingClientRect(), e.closest('[role="group"]')!.getBoundingClientRect()];
      return c.left >= s.left - 1 && c.right <= s.right + 1;
    }))
    .toBe(true);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

test("on a phone the sort and Chọn leave the row to the choices; wider, they are on it", async ({ page }) => {
  await open(page, 390);
  await expect(row(page, "seg").getByRole("button", { name: "Chọn", exact: true })).toBeHidden();
  await open(page, 1024);
  await expect(row(page, "seg").getByRole("button", { name: "Chọn", exact: true })).toBeVisible();
});

test.describe("touch phone", () => {
  test.use({ hasTouch: true, isMobile: true });
  test("every inline option is at least 44px high", async ({ page }) => {
    await open(page, 390);
    for (const id of ["seg", "multi"]) {
      for (const h of await row(page, id).locator('[role="radio"], [aria-pressed]').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height))) {
        expect(h, id).toBeGreaterThanOrEqual(43.5);
      }
    }
  });
});
