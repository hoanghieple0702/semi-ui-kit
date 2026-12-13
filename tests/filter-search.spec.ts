// #332: FilterSpec.searchable: search inside long filter option lists (multi popover, single combobox + listbox,
// FilterPanel), by keyboard, with an input method, at 375px and in both themes, with about 1300 options.
    // 1301 options plus axe over them: about 18s alone on a CI runner, past 30s when 4 workers share its 4 cores (#398)
    test.slow();
import { expect, test, type Locator, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const THEMES = ["dark", "light"] as const;
const example = (page: Page, id: string) => page.locator(`[data-example="${id}"]`);

async function open(page: Page, path: string, theme: (typeof THEMES)[number]) {
  await page.addInitScript((t) => localStorage.setItem("semi-theme", t), theme);
  await page.goto(path);
  await page.addStyleTag({ content: "*,*::before,*::after{transition:none!important;animation:none!important}" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
}

/** A key as an input method (Vietnamese Telex) sends it while composing. */
const imeKey = (field: Locator, key: string) =>
  field.evaluate((el, k) => el.dispatchEvent(new KeyboardEvent("keydown", { key: k, keyCode: 229, isComposing: true, bubbles: true, cancelable: true })), key);

async function axeClean(page: Page, selector: string) {
  const { violations } = await new AxeBuilder({ page }).include(selector).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
}

for (const theme of THEMES) {
  test(`multi: the field filters the checkboxes, ↑/↓, Escape clears then closes, nothing in the URL (${theme})`, async ({ page }) => {
    await open(page, "/components/filter-chip-row/", theme);
    const ex = example(page, "filter-chip-row/searchable");
    const chip = ex.getByRole("button", { name: "Quốc gia" });
    // the options come after mount; then the chip opens by keyboard and the field takes focus
    await expect(async () => {
      await chip.focus();
      await page.keyboard.press("Enter");
      await expect(page.getByRole("checkbox", { name: "Đức" })).toBeAttached({ timeout: 500 });
    }).toPass({ timeout: 10_000 });
    const pop = page.getByRole("dialog", { name: "Quốc gia" });
    const field = pop.getByRole("textbox", { name: "Tìm kiếm quốc gia" });
    await expect(field).toBeFocused();
    expect(await pop.getByRole("checkbox").count()).toBeGreaterThan(240);
    await axeClean(page, '[role="dialog"]');

    // case and Vietnamese marks are ignored, on the label and the value
    await field.fill("duc");
    await expect(pop.getByRole("checkbox")).toHaveCount(1);
    await field.fill("JP");
    await expect(pop.getByRole("checkbox", { name: "Nhật Bản" })).toBeVisible();
    await field.fill("an");
    await page.keyboard.press("ArrowDown");
    const first = pop.getByRole("checkbox").first();
    await expect(first).toBeFocused();
    await page.keyboard.press("Space");
    await expect(first).toBeChecked();
    const firstName = await first.evaluate((el) => (el as HTMLInputElement).labels?.[0]?.querySelector("span.flex-1")?.textContent?.trim() ?? ""); // the label without its count
    expect(firstName).not.toBe("");
    await page.keyboard.press("ArrowUp");
    await expect(field).toBeFocused();
    // a checked option stays listed while it matches
    await field.fill(firstName.slice(0, 3));
    await expect(pop.getByRole("checkbox", { name: firstName })).toBeChecked();
    await field.fill("zzz");
    await expect(pop.getByRole("status")).toHaveText("Không có kết quả");
    await axeClean(page, '[role="dialog"]');

    // an input method's Escape is its own: the query and the popover stay
    await imeKey(field, "Escape");
    await expect(field).toHaveValue("zzz");
    await expect(pop).toBeVisible();
    // Escape clears the query first, the next one closes and returns to the chip
    await page.keyboard.press("Escape");
    await expect(field).toHaveValue("");
    await expect(pop).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(pop).toBeHidden();
    const on = ex.getByRole("button", { name: `Quốc gia: ${firstName}` });
    await expect(on).toBeFocused();
    await expect(page).not.toHaveURL(/zzz|duc|\?/);
    // the query is dropped on close
    await page.keyboard.press("Enter");
    await expect(pop.getByRole("textbox")).toHaveValue("");
  });

  test(`single: a combobox over a listbox, opens on the chosen option, Enter picks, about 1300 options (${theme})`, async ({ page }) => {
    await open(page, "/components/filter-chip-row/", theme);
    const ex = example(page, "filter-chip-row/searchable");
    const chip = ex.getByRole("button", { name: "Mã hàng: Tất cả" });
    await expect(chip).toHaveAttribute("aria-haspopup", "dialog");

    const t0 = Date.now();
    await chip.click();
    const pop = page.getByRole("dialog", { name: "Mã hàng" });
    const field = pop.getByRole("combobox", { name: "Tìm kiếm mã hàng" });
    const list = pop.getByRole("listbox", { name: "Mã hàng" });
    await expect(list.getByRole("option").nth(1299)).toBeAttached();
    const openMs = Date.now() - t0;
    await expect(field).toBeFocused();
    await expect(field).toHaveAttribute("aria-controls", (await list.getAttribute("id"))!);
    await expect(list.getByRole("option")).toHaveCount(1301);
    // it opens on the chosen option ("Tất cả")
    const all = list.getByRole("option", { name: "Tất cả" });
    await expect(all).toHaveAttribute("aria-selected", "true");
    await expect(field).toHaveAttribute("aria-activedescendant", (await all.getAttribute("id"))!);
    await axeClean(page, '[role="dialog"]');

    // typing time with 1300 options (the label and the value are matched without marks)
    const typeMs = await field.evaluate(async (el: HTMLInputElement) => {
      const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
      const frame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r)));
      const times: number[] = [];
      for (const v of ["c", "ca", "ca ", "ca p", "ca ph", "ca phe"]) {
        const s = performance.now();
        set.call(el, v);
        el.dispatchEvent(new Event("input", { bubbles: true }));
        await frame();
        times.push(performance.now() - s);
      }
      return Math.max(...times);
    });
    console.log(`#332 ${theme}: single popover with 1301 options open ${openMs}ms, slowest key stroke ${Math.round(typeMs)}ms`);
    expect(openMs).toBeLessThan(2000);
    expect(typeMs).toBeLessThan(300);
    await expect(list.getByRole("option")).toHaveCount(50);

    // ↑/↓ move the active option, Home / End only with an empty query
    await page.keyboard.press("ArrowDown");
    const second = list.getByRole("option").nth(1);
    await expect(field).toHaveAttribute("aria-activedescendant", (await second.getAttribute("id"))!);
    const secondName = (await second.textContent())!.replace(/\d+$/, "").trim();
    // an input method's Enter does not pick
    await imeKey(field, "Enter");
    await expect(pop).toBeVisible();
    await page.keyboard.press("Enter");
    await expect(pop).toBeHidden();
    const picked = ex.getByRole("button", { name: `Mã hàng: ${secondName}` });
    await expect(picked).toBeFocused();

    // reopened: the chosen option is selected and active; Escape clears, then closes with no change
    await page.keyboard.press("Enter");
    const chosen = list.getByRole("option", { name: secondName });
    await expect(chosen).toHaveAttribute("aria-selected", "true");
    await expect(chosen).toBeInViewport();
    await expect(field).toHaveAttribute("aria-activedescendant", (await chosen.getAttribute("id"))!);
    await page.keyboard.press("End");
    await expect(field).toHaveAttribute("aria-activedescendant", (await list.getByRole("option").last().getAttribute("id"))!);
    await field.fill("0101");
    await expect(list.getByRole("option")).toHaveCount(1);
    await page.keyboard.press("Escape");
    await expect(field).toHaveValue("");
    await page.keyboard.press("Escape");
    await expect(pop).toBeHidden();
    await expect(picked).toBeFocused();
    // picking the clear value clears the filter
    await picked.click();
    await field.fill("tat ca");
    await page.keyboard.press("Enter");
    await expect(ex.getByRole("button", { name: "Mã hàng: Tất cả" })).toBeVisible();
    await expect(ex.getByText("Chưa lọc")).toBeVisible();
  });

  test(`375px: searchable popovers fit the screen and long labels wrap (${theme})`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 760 });
    await open(page, "/components/filter-chip-row/", theme);
    const ex = example(page, "filter-chip-row/searchable");
    await ex.getByRole("button", { name: "Mã hàng: Tất cả" }).click();
    const pop = page.getByRole("dialog", { name: "Mã hàng" });
    await pop.getByRole("combobox").fill("mảnh vụn");
    const box = (await pop.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(375);
    const opt = pop.getByRole("option").first();
    const { overflow, lines } = await opt.evaluate((el) => {
      const label = el.querySelector("span.flex-1")!;
      return { overflow: el.scrollWidth - el.clientWidth, lines: Math.round(label.getBoundingClientRect().height / parseFloat(getComputedStyle(label).lineHeight)) };
    });
    expect(overflow).toBeLessThanOrEqual(0);
    expect(lines).toBeGreaterThan(1);
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await ex.getByRole("button", { name: "Quốc gia" }).click();
    const multi = (await page.getByRole("dialog", { name: "Quốc gia" }).boundingBox())!;
    expect(multi.x + multi.width).toBeLessThanOrEqual(375);
  });

  test(`FilterPanel at 375px: a pinned field over checkboxes and radios, no autofocus, Escape clears first (${theme})`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 760 });
    await open(page, "/components/filter-panel/", theme);
    const ex = example(page, "filter-panel/searchable");
    await ex.getByRole("button", { name: "Bộ lọc" }).click();
    const panel = page.getByRole("dialog", { name: "Bộ lọc" });
    await expect(panel).toBeVisible();
    await panel.getByRole("button", { name: "Quốc gia" }).click();
    const field = panel.getByRole("textbox", { name: "Tìm kiếm quốc gia" });
    await expect(field).toBeVisible();
    await expect(field).not.toBeFocused(); // no keyboard pops up on a phone
    await axeClean(page, '[role="dialog"]');

    // the field stays at the top while its list scrolls
    await panel.getByRole("checkbox").nth(80).scrollIntoViewIfNeeded();
    await expect(field).toBeInViewport();
    await field.fill("duc");
    await panel.getByRole("checkbox", { name: "Đức" }).check();
    await expect(panel.getByRole("button", { name: /Quốc gia/ })).toContainText("1");
    await field.press("Escape");
    await expect(field).toHaveValue("");
    await expect(panel).toBeVisible();
    await panel.getByRole("button", { name: /Quốc gia/ }).click();

    // a single-choice facet: the same field over its radio group
    await panel.getByRole("button", { name: /Mã hàng/ }).click();
    const codes = panel.getByRole("radiogroup", { name: "Mã hàng" });
    const codeField = panel.getByRole("textbox", { name: "Tìm kiếm mã hàng" });
    await expect(codes.getByRole("radio")).toHaveCount(1301);
    await codeField.fill("tom dong lanh");
    await expect(codes.getByRole("radio")).toHaveCount(50);
    await codes.getByRole("radio").first().check();
    await expect(panel.getByRole("button", { name: /Mã hàng/ })).toContainText("Tôm đông lạnh");
    await codeField.fill("zzz");
    await expect(panel.getByRole("status")).toHaveText("Không có kết quả");
    expect(await panel.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
    await axeClean(page, '[role="dialog"]');
    await codeField.press("Escape");
    await expect(panel).toBeVisible();
    await codeField.press("Escape");
    await expect(panel).toBeHidden();
  });
}

test("single: Enter with nothing active keeps the chosen value; Escape makes it active again", async ({ page }) => {
  await open(page, "/components/filter-chip-row/", "dark");
  const ex = example(page, "filter-chip-row/searchable");
  await ex.getByRole("button", { name: "Mã hàng: Tất cả" }).click();
  const pop = page.getByRole("dialog", { name: "Mã hàng" });
  const field = pop.getByRole("combobox");
  await field.fill("0102");
  await page.keyboard.press("Enter");
  const chip = ex.getByRole("button", { name: /^Mã hàng: 0102/ });
  await expect(chip).toBeFocused();
  // reopen, type, clear with Escape: the chosen option is active again, and Enter keeps it
  await page.keyboard.press("Enter");
  await field.fill("ca");
  await page.keyboard.press("Escape");
  await expect(field).toHaveValue("");
  const chosen = pop.getByRole("option", { name: /^0102/ });
  await expect(field).toHaveAttribute("aria-activedescendant", (await chosen.getAttribute("id"))!);
  await page.keyboard.press("Enter");
  await expect(pop).toBeHidden();
  await expect(chip).toBeFocused();
  // an erased query: the same
  await page.keyboard.press("Enter");
  await field.fill("tom");
  await field.fill("");
  await page.keyboard.press("Enter");
  await expect(pop).toBeHidden();
  await expect(chip).toBeVisible();
  // a query with no match: Enter picks nothing and keeps the popover
  await page.keyboard.press("Enter");
  await field.fill("zzz");
  await page.keyboard.press("Enter");
  await expect(pop).toBeVisible();
  await expect(ex.getByRole("button", { name: /^Mã hàng: 0102/ })).toBeVisible();
});

test("FilterPanel at 375px: reopened with a searchable section left open, no field takes focus", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 760 });
  await open(page, "/components/filter-panel/", "light");
  const ex = example(page, "filter-panel/searchable");
  const opener = ex.getByRole("button", { name: "Bộ lọc" });
  await opener.click();
  const panel = page.getByRole("dialog", { name: "Bộ lọc" });
  await panel.getByRole("button", { name: "Quốc gia" }).click();
  const field = panel.getByRole("textbox", { name: "Tìm kiếm quốc gia" });
  await field.fill("duc");
  // a section with a selection opens again with the panel
  await panel.getByRole("checkbox", { name: "Đức" }).check();
  await page.keyboard.press("Escape"); // clears the query
  await page.keyboard.press("Escape"); // closes
  await expect(panel).toBeHidden();
  await opener.click();
  await expect(field).toBeVisible();
  await page.waitForTimeout(200);
  expect(await page.evaluate(() => document.activeElement?.tagName)).not.toBe("INPUT");
});

test("touch (an iPad at md+): no search field takes focus on open; a tap focuses it", async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 1024, height: 768 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  await open(page, "/components/filter-chip-row/", "dark");
  expect(await page.evaluate(() => matchMedia("(hover: hover) and (pointer: fine)").matches)).toBe(false);
  const ex = example(page, "filter-chip-row/searchable");
  // multi: the popover holds focus, not its field
  const chip = ex.getByRole("button", { name: "Quốc gia" });
  await expect(async () => {
    if (!(await page.getByRole("dialog").isVisible())) await chip.tap();
    await expect(page.getByRole("checkbox", { name: "Đức" })).toBeAttached({ timeout: 500 });
  }).toPass({ timeout: 10_000 });
  const pop = page.getByRole("dialog", { name: "Quốc gia" });
  const field = pop.getByRole("textbox", { name: "Tìm kiếm quốc gia" });
  await page.waitForTimeout(150);
  await expect(field).not.toBeFocused();
  expect(await pop.evaluate((el) => el.contains(document.activeElement))).toBe(true);
  await field.tap();
  await expect(field).toBeFocused();
  await field.fill("duc");
  await pop.getByRole("checkbox", { name: "Đức" }).tap();
  await expect(ex.getByRole("button", { name: "Quốc gia: Đức" })).toBeVisible();
  await page.mouse.click(5, 700); // outside: closes
  await expect(pop).toBeHidden();
  // single: the same, and a tap on an option picks it
  await ex.getByRole("button", { name: "Mã hàng: Tất cả" }).tap();
  const single = page.getByRole("dialog", { name: "Mã hàng" });
  const combo = single.getByRole("combobox", { name: "Tìm kiếm mã hàng" });
  await expect(combo).toBeVisible();
  await page.waitForTimeout(150);
  await expect(combo).not.toBeFocused();
  expect(await single.evaluate((el) => el.contains(document.activeElement))).toBe(true);
  await combo.tap();
  await expect(combo).toBeFocused();
  await combo.fill("0303");
  await single.getByRole("option", { name: /^0303/ }).tap();
  await expect(single).toBeHidden();
  await expect(ex.getByRole("button", { name: /^Mã hàng: 0303/ })).toBeVisible();
  await ctx.close();
});

test("a single chip without searchable keeps its radio menu", async ({ page }) => {
  await open(page, "/components/filter-chip-row/", "dark");
  const chip = example(page, "filter-chip-row/views").getByRole("button", { name: "Hộp thư: Tất cả" });
  await expect(chip).toHaveAttribute("aria-haspopup", "menu");
  await chip.click();
  await expect(page.getByRole("menu", { name: "Hộp thư" }).getByRole("menuitemradio")).toHaveCount(4);
  await expect(page.getByRole("combobox")).toHaveCount(0);
});

test("Popover: a scroll while it is open does not pull focus back to its first field", async ({ page }) => {
  await open(page, "/components/filter-chip-row/", "dark");
  const chip = example(page, "filter-chip-row/searchable").getByRole("button", { name: "Quốc gia" });
  await expect(async () => {
    await chip.click();
    await expect(page.getByRole("checkbox", { name: "Đức" })).toBeAttached({ timeout: 500 });
  }).toPass({ timeout: 10_000 });
  const pop = page.getByRole("dialog", { name: "Quốc gia" });
  await page.keyboard.press("ArrowDown");
  const first = pop.getByRole("checkbox").first();
  await expect(first).toBeFocused();
  // the list scrolls (the popover is placed again on every scroll)
  await pop.locator('[data-semi="FilterOptions"]').evaluate((el) => el.scrollBy(0, 200));
  await page.evaluate(() => window.dispatchEvent(new Event("resize")));
  await page.waitForTimeout(150);
  await expect(first).toBeFocused();
});
