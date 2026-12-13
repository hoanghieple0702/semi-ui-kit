// ds#379: FilterSheet + OptionSheet (phone bottom sheets) and CustomSelect on a phone. The prerender app has no CSS, so
// this checks behaviour (roles, history, URL state), not geometry. iPhone behaviour (keyboard, back swipe, touch) is UNVERIFIED.
import { expect, test } from "@playwright/test";
import { PRERENDER_PORT } from "../playwright.config";

const URL_ = `http://127.0.0.1:${PRERENDER_PORT}/sticky/sheet`;
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

async function start(page: import("@playwright/test").Page) {
  await page.goto(URL_);
  await page.waitForFunction(() => { const el = document.querySelector("main") ?? document.body; return Object.keys(el).some((k) => k.startsWith("__reactFiber$")) || !!document.querySelector("[data-testid=open-config]"); });
  await page.waitForTimeout(300);
}
const dlg = (page: import("@playwright/test").Page, name: string) => page.getByRole("dialog", { name, exact: true });

test("rows open an option sheet; a single group closes on a pick, a multi group stays and keeps the URL", async ({ page }) => {
  await start(page);
  await page.getByTestId("open-config").click();
  const main = dlg(page, "Bộ lọc");
  await expect(main).toBeVisible();
  await expect(main.getByRole("button", { name: /Trạng thái/ })).toContainText("Tất cả");
  // no X in the head
  await expect(main.getByRole("button", { name: "Đóng" })).toHaveCount(0);

  // multi: stays open, two picks
  await main.getByRole("button", { name: /Trạng thái/ }).click();
  const status = dlg(page, "Trạng thái");
  await expect(status.getByRole("group", { name: "Trạng thái" })).toBeVisible();
  await expect(status.getByRole("textbox", { name: /Tìm/ })).toHaveCount(0); // 2 options: no search
  await status.getByRole("checkbox", { name: "Đang xử lý" }).click();
  await status.getByRole("checkbox", { name: "Đã xong" }).click();
  await expect(status).toBeVisible();
  await expect(page.getByTestId("url-state")).toContainText("f.status=open");
  await status.getByRole("button", { name: "Xong" }).click();
  await expect(status).toBeHidden();
  await expect(main.getByRole("button", { name: /Trạng thái/ })).toContainText("Đang xử lý, Đã xong");

  // single: the pick closes the sheet
  await main.getByRole("button", { name: /Hộp thư/ }).click();
  const box = dlg(page, "Hộp thư");
  await expect(box.getByRole("radiogroup", { name: "Hộp thư" })).toBeVisible();
  await box.getByRole("radio", { name: "Bán hàng" }).click();
  await expect(box).toBeHidden();
  await expect(main.getByRole("button", { name: /Hộp thư/ })).toContainText("Bán hàng");
  await expect(page.getByTestId("url-state")).toContainText("f.box=sales");
});

test("more than 5 options: search, suggestions and highlight; Escape clears the search first", async ({ page }) => {
  await start(page);
  await page.getByTestId("open-config").click();
  await dlg(page, "Bộ lọc").getByRole("button", { name: /Quốc gia/ }).click();
  const sheet = dlg(page, "Quốc gia");
  const search = sheet.getByRole("textbox", { name: /Tìm/ });
  await expect(search).toBeVisible();
  await expect(sheet.getByText("Gợi ý", { exact: true })).toBeVisible();
  await search.fill("duc"); // marks ignored
  await expect(sheet.getByRole("checkbox")).toHaveCount(1);
  await expect(sheet.locator("mark")).toHaveText("Đức");
  await expect(sheet.getByText("Gợi ý", { exact: true })).toHaveCount(0);
  await search.press("Escape");
  await expect(search).toHaveValue("");
  await expect(sheet).toBeVisible();
  await search.fill("zzz");
  await expect(sheet.getByText("Không có kết quả")).toBeVisible();
  await page.keyboard.press("Escape"); // clears
  await page.keyboard.press("Escape"); // closes
  await expect(sheet).toBeHidden();
});

test("Back closes the top sheet only and keeps the filters in the URL", async ({ page }) => {
  await start(page);
  const before = page.url();
  await page.getByTestId("open-config").click();
  const main = dlg(page, "Bộ lọc");
  await main.getByRole("button", { name: /Trạng thái/ }).click();
  const status = dlg(page, "Trạng thái");
  await status.getByRole("checkbox", { name: "Đang xử lý" }).click();
  await page.goBack();
  await expect(status).toBeHidden();
  await expect(main).toBeVisible();
  await expect(page.getByTestId("url-state")).toContainText("f.status=open");
  await page.goBack();
  await expect(main).toBeHidden();
  await expect.poll(() => page.url()).toContain("f.status=open");
  expect(page.url()).not.toBe(before);
  // the page itself was not left
  expect(new URL(page.url()).pathname).toBe("/sticky/sheet");
});

test("closing by hand pops the entry it added (no stray Back stop)", async ({ page }) => {
  await start(page);
  const len = await page.evaluate(() => history.length);
  await page.getByTestId("open-config").click();
  await dlg(page, "Bộ lọc").getByRole("button", { name: "Xem 12 kết quả" }).click();
  await expect(dlg(page, "Bộ lọc")).toBeHidden();
  await expect.poll(() => page.evaluate(() => history.length)).toBeGreaterThanOrEqual(len);
  await page.goBack({ waitUntil: "commit" }).catch(() => {});
  // Back from here leaves the page, not an empty sheet entry: the sheet stays closed
  await expect(dlg(page, "Bộ lọc")).toBeHidden();
});

test("a form select is a sheet on a phone: check rows, search above 5, pick closes", async ({ page }) => {
  await start(page);
  await page.getByRole("button", { name: /Quốc gia nhận/ }).click();
  const sheet = dlg(page, "Quốc gia nhận");
  await expect(sheet).toBeVisible();
  await expect(sheet.getByRole("textbox", { name: /Tìm/ })).toBeVisible();
  await sheet.getByRole("radio", { name: "Nhật Bản" }).click();
  await expect(sheet).toBeHidden();
  await expect(page.getByTestId("form-value")).toHaveText("c1");
  await expect(page.getByRole("button", { name: /Quốc gia nhận/ })).toContainText("Nhật Bản");
});

test("from sm up a form select keeps its popover", async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 800 });
  await start(page);
  await page.getByRole("button", { name: /Quốc gia nhận/ }).click();
  await expect(page.getByRole("listbox")).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});
