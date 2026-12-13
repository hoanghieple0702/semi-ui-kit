// Filled twins on /icons/ (#417): both variants and their JSX, outline fallback, and a `more` as heavy as its neighbours.
import { expect, test } from "@playwright/test";

test.use({ permissions: ["clipboard-read", "clipboard-write"] });

const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

test("an icon with a twin shows both and copies the filled usage; one without shows the outline only", async ({ page }) => {
  await page.goto(`${BASE}/icons/?q=thumbsDown`);
  const copy = page.getByRole("button", { name: 'Copy <Icon name="thumbsDown" filled />' });
  await expect(copy.locator('svg[fill="currentColor"]')).toHaveCount(1);
  await copy.click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('<Icon name="thumbsDown" filled />');
  await expect(page.getByTestId("real-size").locator("svg")).toHaveCount(3);

  await page.goto(`${BASE}/icons/?q=plus`);
  await expect(page.getByRole("button", { name: 'Copy <Icon name="plus" />', exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /name="plus" filled/ })).toHaveCount(0);
  await expect(page.getByTestId("real-size").locator("svg")).toHaveCount(2);
});

test("the more dots are at least a sixth of the box tall", async ({ page }) => {
  await page.goto(`${BASE}/icons/?q=more`);
  const dot = await page.getByTestId("real-size").locator("svg").last().evaluate((svg: SVGSVGElement) => {
    const path = svg.querySelector("path")!;
    // the computed stroke is a number of the 24 box, with or without "px" or a calc() around it
    return path.getBBox().height + Number(getComputedStyle(svg).strokeWidth.match(/[\d.]+/)?.[0]);
  });
  expect(dot).toBeGreaterThanOrEqual(3.5);
});

test("the filled view copies the filled usage from a card and offers every icon when nothing filled matches", async ({ page }) => {
  await page.goto(`${BASE}/icons/?q=thumbsDown`);
  await page.getByRole("button", { name: "Bản vẽ: Mọi icon" }).click();
  await page.getByRole("option", { name: "Có bản tô đặc" }).click();
  await page.getByTitle('Copy <Icon name="thumbsDown" filled />').click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('<Icon name="thumbsDown" filled />');

  await page.getByRole("searchbox").fill("horizontalRule");
  await expect(page.getByText("Không có icon tô đặc nào khớp “horizontalRule”")).toBeVisible();
  await page.getByRole("button", { name: "Mọi icon", exact: true }).click();
  await expect(page.getByTitle('Copy <Icon name="horizontalRule" />')).toBeVisible();
});
