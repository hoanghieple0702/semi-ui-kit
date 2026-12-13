// The bottom fade of a scroller is an overlay (#369): the scroller's own ::after (a sticky box of no net height), not a
// mask on the scrolled content and not a node beside it. Geometry on the static demo pages (app/demo/scroll-fade,
// app/demo/sticky-reader); the prerender app has no CSS, so it only checks SSR and hydration.
import { expect, test, type Locator, type Page } from "@playwright/test";

const FADE = "[data-scroll-fade]";

async function open(page: Page, width = 1280, height = 800) {
  await page.setViewportSize({ width, height });
  await page.goto("/demo/scroll-fade/");
  await expect(page.locator('[role="dialog"][aria-label="Danh sách dài"]')).toBeVisible();
  await expect(page.locator('[role="dialog"][aria-label="Danh sách dài"]')).toHaveAttribute("data-scroll-fade", "");
}
const popover = (page: Page) => page.locator('[role="dialog"][aria-label="Danh sách dài"]');
const area = (page: Page, label: string) => page.getByRole("region", { name: label, exact: true });

/** The pseudo's computed box (a pseudo-element has no rect: its height and offsets are read from the style). */
const pseudo = (loc: Locator) =>
  loc.evaluate((el) => {
    const s = getComputedStyle(el, "::after");
    return { position: s.position, z: s.zIndex, height: parseFloat(s.height), content: s.content, pointer: s.pointerEvents, bg: s.backgroundImage };
  });

/** The pixels of a strip at the bottom of a scroller, with and without the fade, to see that the fade is painted. */
async function strip(page: Page, loc: Locator, offset: number) {
  const b = (await loc.boundingBox())!;
  return page.screenshot({ clip: { x: b.x + 8, y: b.y + b.height - offset - 2, width: Math.min(120, b.width - 16), height: 2 } });
}
async function paintedByFade(page: Page, loc: Locator, offset: number) {
  const faded = await strip(page, loc, offset);
  await loc.evaluate((el) => el.removeAttribute("data-scroll-fade"));
  const plain = await strip(page, loc, offset);
  await loc.evaluate((el) => el.setAttribute("data-scroll-fade", ""));
  return !faded.equals(plain);
}

test("a fixed, z-indexed popover fades at its bottom: an overlay in its own stacking context, not a mask", async ({ page }) => {
  await open(page);
  const pop = popover(page);
  expect(await pop.evaluate((el) => getComputedStyle(el).position)).toBe("fixed");
  const p = await pseudo(pop);
  expect(p.position).toBe("sticky");
  expect(p.z).toBe("1");
  expect(p.pointer).toBe("none");
  expect(p.height).toBeGreaterThan(8);
  expect(p.height).toBeLessThanOrEqual(48);
  expect(p.bg).toContain("linear-gradient");
  // nothing is masked, and no node was added: every [data-scroll-fade] is a scroller itself
  expect(await page.evaluate(() => document.querySelectorAll('[style*="mask"]').length)).toBe(0);
  expect(await page.evaluate((s) => Array.from(document.querySelectorAll(s)).every((e) => e.scrollHeight > e.clientHeight), FADE)).toBe(true);
  expect(await paintedByFade(page, pop, 6)).toBe(true); // the bottom is faded ...
  expect(await paintedByFade(page, pop, 150)).toBe(false); // ... only there
  // the height follows the scroll, the box does not move: half way it is the same, at the end there is no fade
  await pop.evaluate((el) => { el.scrollTop = 40; });
  await expect.poll(async () => (await pseudo(pop)).height).toBeGreaterThan(8);
  expect(await paintedByFade(page, pop, 6)).toBe(true);
  await pop.evaluate((el) => { el.scrollTop = el.scrollHeight; });
  await expect(pop).not.toHaveAttribute("data-scroll-fade", "");
  await pop.evaluate((el) => { el.scrollTop = 0; });
  await expect(pop).toHaveAttribute("data-scroll-fade", "");
});

test("the overlay adds no node to a React-owned parent and is gone with the element", async ({ page }) => {
  await open(page);
  const parent = page.locator('[data-test="parent"]');
  expect(await parent.evaluate((el) => el.children.length)).toBe(1);
  // the :first-child rule (bg-accent on the ScrollArea) still hits the ScrollArea, which has exactly its own five children
  const wrap = parent.locator('[data-semi="ScrollArea"]');
  expect(await wrap.evaluate((el) => el.children.length)).toBe(5);
  expect(await wrap.evaluate((el) => getComputedStyle(el).backgroundColor)).not.toBe("rgba(0, 0, 0, 0)");
  // the popover closes: its fade goes with it, nothing is left behind and nothing throws
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.keyboard.press("Escape");
  await expect(popover(page)).toHaveCount(0);
  expect(await page.locator(FADE).count()).toBe(2); // the two ScrollAreas
  // an element taken out of the page lets go of its observers: a resize and a theme change after it are harmless
  await page.evaluate(() => document.querySelector('[data-test="parent"]')!.remove());
  await page.setViewportSize({ width: 1000, height: 700 });
  await page.evaluate(() => { document.documentElement.dataset.theme = document.documentElement.dataset.theme === "dark" ? "light" : "dark"; });
  await page.waitForTimeout(150);
  expect(errors).toEqual([]);
});

for (const theme of ["dark", "light"] as const) {
  test(`the fade takes the surface it sits on, ${theme} theme and after a theme change`, async ({ page }) => {
    await open(page);
    const first = theme === "dark" ? "light" : "dark";
    await page.evaluate((t) => { document.documentElement.dataset.theme = t; }, first);
    await page.evaluate((t) => { document.documentElement.dataset.theme = t; }, theme);
    const scroller = area(page, "Danh sách");
    await expect(scroller).toHaveAttribute("data-scroll-fade", "");
    // the area sits on its wrapper's bg-panel: the fade ends in exactly that colour
    await expect
      .poll(() => scroller.evaluate((el) => el.style.getPropertyValue("--semi-fade-bg") === getComputedStyle(el.parentElement!).backgroundColor))
      .toBe(true);
  });
}

test("right to left: the fade spans the whole width; reduced motion changes nothing (it is no motion)", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  const rtl = area(page, "Danh sách RTL");
  await expect(rtl).toHaveAttribute("data-scroll-fade", "");
  expect(await rtl.evaluate((el) => [el.style.getPropertyValue("--semi-fade-w"), el.style.getPropertyValue("--semi-fade-x")])).toEqual(["auto", "0px"]);
  const b = (await rtl.boundingBox())!;
  for (const x of [b.x + 8, b.x + b.width - 40]) {
    const faded = await page.screenshot({ clip: { x, y: b.y + b.height - 8, width: 30, height: 2 } });
    await rtl.evaluate((el) => el.removeAttribute("data-scroll-fade"));
    const plain = await page.screenshot({ clip: { x, y: b.y + b.height - 8, width: 30, height: 2 } });
    await rtl.evaluate((el) => el.setAttribute("data-scroll-fade", ""));
    expect(faded.equals(plain), `x=${x}`).toBe(false);
  }
});

// A reader panel beside a list under a StickyContextBar sticks the moment the bar sticks and always ends at the bottom
// of the view, scrolled or not (it used to run past it, or scroll on after the bar).
test("a reader panel beside a list sticks with the bar and ends at the bottom of the view", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 700 });
  await page.goto("/demo/sticky-reader/?open=m-1");
  await page.waitForFunction(() => !!document.getElementById("main")?.style.getPropertyValue("--sticky-pin"));
  const read = () =>
    page.evaluate(() => {
      const main = document.getElementById("main")!;
      const pane = document.querySelector<HTMLElement>("[data-reader-pane]")!;
      const bar = document.querySelector<HTMLElement>("[data-sticky-bar]")!;
      const m = main.getBoundingClientRect();
      const r = pane.getBoundingClientRect();
      return { top: r.top, bottom: r.bottom, view: m.top + main.clientTop + main.clientHeight, barBottom: bar.getBoundingClientRect().bottom, stuck: bar.hasAttribute("data-stuck"), scroll: main.scrollTop, pin: parseFloat(main.style.getPropertyValue("--sticky-pin")), gap: parseFloat(main.style.getPropertyValue("--sticky-gap")) || 0 };
    });
  const at = async (y: number) => {
    await page.evaluate((v) => { document.getElementById("main")!.scrollTop = v; }, y);
    await page.waitForTimeout(120);
    return read();
  };
  const start = await at(0);
  expect(start.bottom, "at the top").toBeLessThanOrEqual(start.view + 1);
  expect(start.view - start.bottom, "at the top: down to the bottom of the view").toBeLessThanOrEqual(1);
  const pin = start.pin;
  const stuck = await at(pin + 1);
  expect(stuck.stuck).toBe(true);
  const stuck2 = await at(pin + 250);
  expect(Math.abs(stuck2.top - stuck.top), "stops moving the moment the bar sticks").toBeLessThanOrEqual(1);
  expect(Math.abs(stuck2.top - stuck2.barBottom - stuck2.gap), "under the bar, at the gap the list keeps").toBeLessThanOrEqual(1);
  expect(Math.abs(stuck2.view - stuck2.bottom), "stuck: down to the bottom of the view").toBeLessThanOrEqual(1);
  const end = await at(1e6);
  expect(Math.abs(end.view - end.bottom), "at the end of the page").toBeLessThanOrEqual(1);
});
