// Is a logo SVG plain drawing? Used by scripts/sync-logos.mjs and by the test that scans logos/**/*.svg.
// An allow-list: an element or a reference that is not listed is refused, whatever it would do.
const ELEMENTS = new Set(
  ("svg g defs title path circle ellipse rect use mask clipPath linearGradient radialGradient stop style filter " +
    "feFlood feBlend feGaussianBlur feComposite feMerge feMergeNode feOffset feColorMatrix feMorphology").split(" "),
);

/** What is wrong with the SVG, or null. */
export function svgProblem(text) {
  if (/<!|<\?(?!xml\s)/.test(text)) return "a comment, DOCTYPE, CDATA or processing instruction";
  for (const [, name] of text.matchAll(/<\/?(?![/?!])([^\s/>]*)/g)) if (!ELEMENTS.has(name)) return `element <${name}>`;
  if (/[\s"'/]on[a-z]+\s*=/i.test(text)) return "an event handler";
  if (/javascript\s*:|@import|&#|\\/i.test(text)) return "a script URL, @import or an escaped character";
  // every reference stays inside the file (a drawing may embed a bitmap)
  for (const [, , value] of text.matchAll(/(?:\bhref|\bsrc)\s*=\s*(["'])(.*?)\1/gis)) if (!/^(#|data:image\/(png|jpeg);)/.test(value.trim())) return `a reference to ${value.slice(0, 40)}`;
  for (const [, value] of text.matchAll(/url\(\s*["']?([^)"']*)/gi)) if (!value.startsWith("#")) return `url(${value.slice(0, 40)})`;
  return null;
}
