import React from "react";

/** Lower-case, marks removed, one output character per input character, so a match index maps back onto the text. */
const fold = (s: string) =>
  Array.from(s, (c) => {
    const b = c.toLowerCase() === "đ" ? "d" : c.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
    return b.length === 1 ? b : c.toLowerCase();
  }).join("");

/** The [start, end) range of the first match of `query` in `text` (marks and case ignored), or null. */
export function matchRange(text: string, query: string): [number, number] | null {
  const q = fold(query.trim());
  if (!q) return null;
  const at = fold(text).indexOf(q);
  return at < 0 ? null : [at, at + q.length];
}

/** `text` with the first match of `query` in bold (marks and case ignored); plain text without a query. */
export function MatchText({ text, query }: { text: string; query?: string }) {
  const r = query ? matchRange(text, query) : null;
  if (!r) return <span data-semi="MatchText">{text}</span>;
  return (
    <span data-semi="MatchText">
      {text.slice(0, r[0])}
      <mark className="bg-transparent text-strong font-semibold">{text.slice(r[0], r[1])}</mark>
      {text.slice(r[1])}
    </span>
  );
}
