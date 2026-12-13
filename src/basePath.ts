/**
 * An app address for a plain `<a>`, which gets no `basePath` from Next: `root` is what `<Link href="/">` renders.
 * Absolute URLs, relative addresses and addresses already under the base path are returned as they are.
 */
export function underBasePath(href: string, root: string | null | undefined): string {
  const base = (root ?? "").replace(/\/$/, "");
  if (!base || !href.startsWith("/") || href.startsWith("//")) return href;
  const path = href.split(/[?#]/)[0];
  return path === base || path.startsWith(`${base}/`) ? href : base + href;
}
