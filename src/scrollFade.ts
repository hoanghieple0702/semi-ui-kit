// Internal (not exported from index.ts). The one gradient exception (an edge fade that says there is more): a vertical
// scroller with more below fades out at its bottom edge. The fade is an overlay, never a mask on the scrolled content (a
// mask moves with the content and is recomputed on each scroll event, so on a fast scroll it lagged and "jumped"): the
// scroller's own `::after` (styles/base-global.css, `[data-scroll-fade]`), a zero-net-height sticky box at the end of the
// scroll content, painted `--semi-fade-h` tall over the bottom of the view in the surface the scroller sits on.
// A pseudo-element, not a node: it adds nothing to a parent React owns (`:first-child`, `space-y`, `first:` rules and a
// flex or grid parent see no new child), it is in the scroller's own stacking context (a fixed, z-indexed popover, menu or
// sheet works as a page region does), it is clipped by the scroller's own radius, and it goes with the element. The scroll
// only changes `--semi-fade-h`; the position is the browser's sticky.
// Nothing here outlives an element: its observers are disconnected when the element is not connected any more (seen by
// its next resize / mutation, or the next resize or theme callback), and the two document-wide listeners exist only while
// a scroller is bound.

/** The fade is this many spacing steps tall. */
const FADE_STEPS = 12;
const VARS = ["--semi-fade-h", "--semi-fade-bg", "--semi-fade-gap", "--semi-fade-inset", "--semi-fade-pad", "--semi-fade-x", "--semi-fade-w"];

const bound = new Set<HTMLElement>();

/** The colour a scroller sits on: its own background, else the nearest ancestor's that is not transparent. */
function surface(el: HTMLElement): string {
  for (let n: HTMLElement | null = el; n; n = n.parentElement) {
    const c = getComputedStyle(n).backgroundColor;
    if (c && c !== "transparent" && !/^rgba\(\s*[\d.]+,\s*[\d.]+,\s*[\d.]+,\s*0\s*\)$/.test(c)) return c;
  }
  return "var(--semi-panel)";
}

// document-wide: one resize listener and one theme observer for all scrollers, removed with the last one
const refresh = new Set<() => void>();
let themeObserver: MutationObserver | null = null;
const sweep = () => {
  for (const f of Array.from(refresh)) f();
};
function retain(f: () => void) {
  refresh.add(f);
  if (refresh.size !== 1) return;
  window.addEventListener("resize", sweep);
  // a theme change recolours the surface
  themeObserver = new MutationObserver(sweep);
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme", "data-style"] });
}
function release(f: () => void) {
  refresh.delete(f);
  if (refresh.size) return;
  window.removeEventListener("resize", sweep);
  themeObserver?.disconnect();
  themeObserver = null;
}

/** Ref callback for a vertical scroll area: `ref={scrollFade}`. A `data-fade-inset` scroller ends the fade above its bottom padding (tab bar). */
export function scrollFade(target: HTMLElement | null): void {
  if (!target || bound.has(target) || typeof ResizeObserver === "undefined" || target instanceof HTMLTextAreaElement) return;
  const el: HTMLElement = target;
  bound.add(el);
  let overlays: HTMLElement[] | null = null; // sticky / fixed descendants, looked up again when the content changes
  let on = false;
  let fade = 0; // the fade's height in px, from the spacing token
  let pad = 0; // the bottom padding: the sticky box cannot leave the content box, so the fade is only as tall as the content left
  let color = "";

  const set = (name: string, value: string) => {
    if (el.style.getPropertyValue(name) !== value) el.style.setProperty(name, value);
  };
  const off = () => {
    if (!on) return;
    on = false;
    el.removeAttribute("data-scroll-fade");
    el.style.removeProperty("--semi-fade-h");
  };
  /** The scroll changes only the height. */
  const height = () => {
    const more = el.scrollHeight - el.clientHeight - el.scrollTop - pad;
    set("--semi-fade-h", `${Math.max(0, Math.min(fade, more))}px`);
  };

  function apply(full = true) {
    if (!el.isConnected) return destroy();
    const cs = getComputedStyle(el);
    const more = el.scrollHeight - el.clientHeight - el.scrollTop;
    if (more <= 1 || !/auto|scroll/.test(cs.overflowY)) return off();
    if (!full && on) return height();
    pad = parseFloat(cs.paddingBottom) || 0;
    // the fade's height in px, from the spacing token, read through scroll padding. That padding stays, so a focused row
    // is clear of the fade, only where no style sets its own; never on the shell card, whose padding a sheet sets.
    el.style.scrollPaddingBottom = "";
    const own = getComputedStyle(el).scrollPaddingBottom;
    el.style.scrollPaddingBottom = `calc(var(--spacing) * ${FADE_STEPS})`;
    fade = parseFloat(getComputedStyle(el).scrollPaddingBottom) || 0;
    if (own !== "auto" || el.dataset.fadeInset !== undefined || el.hasAttribute("data-shell-card")) el.style.scrollPaddingBottom = "";

    const box = el.getBoundingClientRect();
    const bottom = box.top + el.clientTop + el.clientHeight;
    let edge = bottom;
    if (el.dataset.fadeInset !== undefined) edge -= pad;
    overlays ??= Array.from(el.querySelectorAll<HTMLElement>('[class*="sticky"],[class*="fixed"]'));
    for (const p of overlays) {
      const s = getComputedStyle(p);
      if (s.position !== "sticky" || s.bottom === "auto") continue;
      const r = p.getBoundingClientRect();
      // never fade what is pinned over the content (a footer): the fade ends above it
      if (r.height && r.bottom >= edge - fade / 2) edge = Math.min(edge, r.top);
    }
    // A panel inside that scrolls on its own and sticks beside the content (a reader beside a list) has its own fade: this
    // one covers only the rest of the width, so it follows the list, not the panel.
    const width = el.clientWidth;
    const x0 = box.left + el.clientLeft;
    let x = 0;
    let w = width;
    for (const p of el.querySelectorAll<HTMLElement>("[data-reader-pane]")) {
      if (getComputedStyle(p).position !== "sticky") continue;
      const r = p.getBoundingClientRect();
      if (r.left - x0 > x0 + width - r.right) {
        x = 0;
        w = Math.max(0, r.left - x0);
      } else {
        x = Math.max(0, r.right - x0);
        w = Math.max(0, width - x);
      }
    }
    if (cs.direction === "rtl") x = width - x - w; // the box is placed from the inline start
    const c = surface(el);
    if (c !== color) {
      color = c;
      set("--semi-fade-bg", c);
    }
    set("--semi-fade-gap", `${parseFloat(cs.rowGap) || 0}px`);
    set("--semi-fade-inset", `${Math.max(0, bottom - edge)}px`);
    set("--semi-fade-pad", `${pad}px`);
    set("--semi-fade-x", `${x}px`);
    set("--semi-fade-w", w === width ? "auto" : `${w}px`);
    height();
    if (!on) {
      on = true;
      el.setAttribute("data-scroll-fade", "");
    }
  }

  const ro = new ResizeObserver(() => apply());
  const observe = () => {
    ro.observe(el);
    for (const child of Array.from(el.children)) ro.observe(child);
  };
  // not `style` (the custom properties are styles) and not `data-scroll-fade` (ours)
  const mo = new MutationObserver(() => {
    overlays = null;
    observe();
    apply();
  });
  const onScroll = () => apply(false);
  const onSettle = () => apply();
  const again = () => {
    color = "";
    apply();
  };
  function destroy() {
    ro.disconnect();
    mo.disconnect();
    el.removeEventListener("scroll", onScroll);
    el.removeEventListener("animationend", onSettle);
    el.removeEventListener("transitionend", onSettle);
    release(again);
    bound.delete(el);
    on = false;
    el.removeAttribute("data-scroll-fade");
    for (const v of VARS) el.style.removeProperty(v);
  }

  observe();
  mo.observe(el, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["class", "hidden"] });
  el.addEventListener("scroll", onScroll, { passive: true });
  el.addEventListener("animationend", onSettle); // a popover or sheet that scales or slides in is measured again
  el.addEventListener("transitionend", onSettle);
  retain(again);
  apply();
}
