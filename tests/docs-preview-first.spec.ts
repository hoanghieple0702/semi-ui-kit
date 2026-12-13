// Component pages show the component first (#422): on entry the first live example is inside the first viewport, on a
// desktop and on a phone, and the text (description, when to use, import, API) comes after the examples.
import { expect, test } from "@playwright/test";

/** A small example, a tall one, a full-screen one (iframe), one with a six-line description, a pattern page. */
const SAMPLE = ["button", "app-shell", "states", "data-table", "filter-chip-row", "list-reader", "sticky-context-bar", "agent-run"];
/** At least this much of the first preview must show (less only when the whole preview is shorter). */
const VISIBLE = 200;

for (const [name, viewport] of [["desktop", { width: 1280, height: 720 }], ["phone", { width: 375, height: 667 }]] as const) {
  test.describe(name, () => {
    test.use({ viewport, hasTouch: name === "phone", isMobile: name === "phone" });
    for (const id of SAMPLE) {
      test(`${id}: the first example is in the first viewport`, async ({ page }) => {
        await page.goto(`/components/${id}/`);
        await page.waitForSelector("html[data-hydrated]");
        const preview = page.locator("[data-example-preview]").first();
        await expect(preview).toBeVisible();
        const box = (await preview.boundingBox())!;
        expect(viewport.height - box.y, "visible height of the first preview").toBeGreaterThanOrEqual(Math.min(box.height, VISIBLE));
      });
    }
  });
}

test("title, then examples, then the text; an example's anchor still scrolls to it", async ({ page }) => {
  await page.goto("/components/button/#button-sizes");
  await page.waitForSelector("html[data-hydrated]");
  await expect(page.locator('[data-example="button/sizes"]')).toBeInViewport();
  const headings = await page.locator("article[data-doc] :is(h1, h2)").allTextContents();
  const at = (text: string) => headings.indexOf(text);
  expect(at("Button")).toBe(0);
  expect(at("Ví dụ")).toBe(1);
  for (const text of ["Mô tả", "Khi nào dùng", "Import", "API"]) expect(at(text), text).toBeGreaterThan(at("Ví dụ"));
  expect(at("Mô tả")).toBeLessThan(at("API"));
});
