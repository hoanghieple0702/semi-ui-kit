# Search pill

The wide pill search of a list page (one per page), with an optional round `config` button (filters and sort in one panel, below 640px) and an `actions` slot outside the pill for `<BarActions>` when pinned in StickyContextBar. Typing is debounced (250 ms), Escape and the clear button clear at once, an optional key (/) focuses it.

## When to use

- The search of a list, grid or DataTable page, above its filter chips (inside StickyContextBar).

## Use something else when

| Need | Use |
|---|---|
| A search among the toolbar's icon buttons (a small page, few rows) | SubpageToolbar onSearchChange (SearchInput) |
| Jump to any page or action from anywhere | Command |
| A search field inside a form or a popover | Input with a search icon (InputGroup) |

## Import

```tsx
import { SearchPill } from "@semi/ui";
```

## Examples

### Search

```tsx
"use client";

import { useState } from "react";
import { SearchPill } from "@semi/ui";

export default function SearchPillDefault() {
  const [q, setQ] = useState("");
  return (
    <div className="flex flex-col gap-2 w-full">
      <SearchPill value={q} onChange={setQ} label="Tìm khách hàng" placeholder="Tìm khách, quốc gia, mặt hàng…" focusKey="/" />
      <p className="text-ui text-muted">
        Đang tìm: <span className="text-strong">{q || "—"}</span> (gõ xong 250 ms mới gửi; Esc để xoá; phím / để vào ô tìm)
      </p>
    </div>
  );
}
```

### Config button and page actions

```tsx
"use client";

import { useState } from "react";
import { BarActions, SearchPill, toast } from "@semi/ui";

export default function SearchPillConfig() {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  return (
    <div className="flex flex-col gap-2 w-full">
      {/* below 640px the pill has the round config button; `actions` sit outside it and show only while a StickyContextBar around the pill is stuck (not here) */}
      <SearchPill
        value={q}
        onChange={setQ}
        label="Tìm khách hàng"
        placeholder="Tìm khách, quốc gia…"
        config={{ onClick: () => setOpen((v) => !v), badge: 2, open }}
        actions={<BarActions actions={[{ key: "add", label: "Thêm khách hàng", icon: "plus", primary: true, onSelect: () => toast({ title: "Thêm khách hàng" }) }]} />}
      />
      <p className="text-ui text-muted">Dưới 640px: nút tròn bộ lọc và sắp xếp (2 đang áp dụng) trong ô tìm; {open ? "bảng đang mở" : "bảng đóng"}.</p>
    </div>
  );
}
```

## API

### SearchPill

The wide pill search of a list page: one per page, it feeds the list (or DataTable). Typing calls `onChange` after
`debounce` ms; the clear button and Escape clear at once. A history push of useFilterParams / useDetailParam /
openDetail during the debounce sends the pending text first, so the query stays on the entry it was typed on. `focusKey` ("/") focuses it from anywhere on the page
(not while typing in another field).

| Prop | Type | Default | Description |
|---|---|---|---|
| `value` * | `string` |  |  |
| `onChange` * | `(value: string) => void` |  | Gets the text after the debounce. For a query in the URL write it at once with `useFilterParams().setParams({ q: v }, "replace")`: a push during the debounce (opening a row, a filter chip) then keeps it on the list's entry. `router.replace`, nuqs or state + an effect land after that push. |
| `label` * | `string` |  | Accessible name ("Tìm khách hàng"); also the placeholder when none is given. |
| `placeholder` | `string` |  |  |
| `debounce` | `number` | `250` | Milliseconds to wait after the last key before `onChange` (0: every key). |
| `focusKey` | `string` |  | A key that focuses the field from anywhere on the page, e.g. "/". Shown as a key cap while the field is empty. |
| `shortcut` | `string` |  | Key cap shown while empty when the app binds the shortcut itself ("⌘K" for a command palette). |
| `trailing` | `React.ReactNode` |  | Extra tools at the right end (pinned `<BarActions />`, image search, voice). |
| `config` | `{ onClick: () => void; /** Filter groups with a selection, plus 1 when the sort is not the default. 0 hides the badge. */ badge?: number; /** Accessible name and tooltip (default locale `filtersAndSort`, which also says the count). */ label?: string; /** The panel is open (`aria-expanded`). */ open?: boolean; }` |  | The one round button at the right end of the pill, below 640px only, that opens the page's config panel (filters and sort together; there is no search field in the panel, the pill is the search). Wider screens show the filter row instead. The page keeps its panel open state and its filters; the button shows how many are on. Exception: `FilterChipRow inline` stays on phones, and `config` holds only the sort (an `OptionSheet`). |
| `actions` | `React.ReactNode` |  | Outside the pill, at its right: the page's `<BarActions />`. With it the pill and the actions are one row; the pill takes the whole row while the actions are hidden. In a `StickyContextBar` row beside the filters (from 1024px) the two share the search's 16rem: the pill narrows while the actions show, the filters do not move. |
| `className` | `string` |  |  |

## Accessibility

- label is required: it names the field (type=search) and is the placeholder when none is given.
- focusKey is ignored while typing in another field and with ⌘ / Ctrl / Alt; the key cap is hidden from screen readers.

## Notes

- **Same row on wide screens (#380; product-agnostic).** From 1024px (`lg`) the filter slot sits beside the search, which is then 16rem, when the bar is wide enough for the search and the width reserved for the slot: 30rem for a `FilterChipRow` (748px inside the bar), 46rem for one with `leading` views (1004px), 16rem for any other slot (524px); only content wider than the reserve counts instead. Filters, sort and view then share the row instead of stacking under a full-width search; the chips scroll. The reserve does not depend on selection mode or the labels, so entering it, ticking a row or picking a sort never changes the bar's height while the slot's content fits the reserve. Longer labels (a bulk action such as "Mark as shipped", long sort names) can make the content wider than the reserve just above a threshold: the slot then takes its own row, nothing is cut and the chips keep at least 10rem. It is CSS only, so a change of content needs no recompute. In a narrower bar the filters drop to their own row and the search fills the first. `StickyContextBar` does it for its children (the search first, then one filters slot: `FilterChipRow`, a select, or the inline choices of a one-filter page, #385); the stuck bar keeps the same layout, and the pinned actions share the search's 16rem, so the filters do not move. Below 1024px they stack as before; below 640px the pill has `config` (one round filters-and-sort button), the filter slot is `max-sm:hidden` (except a `FilterChipRow inline`, which stays). A search alone stays full width. Test: `tests/same-row.spec.ts`.
- `config` is the phone's one filters-and-sort button (below 640px; the panel has no search field, the pill is the search): its badge counts the filter groups with a selection, plus 1 when the sort is not the default. From 640px the page shows FilterChipRow instead.
- `actions` takes `<BarActions />`: outside the pill at its right, only while the bar is stuck and the field has no focus. One action is a round button, several are one round `•••` menu; the primary is first and icon-only on phones unless its `showLabel` is set (where the icon alone is unclear, could be mistaken or several look alike).
- Controlled: keep the query in the URL (?q=) so a reload or a shared link keeps it; the field shows a value changed from outside (Back, Xoá lọc).
- One search per page, feeding the list or DataTable (C-021 D5): never a second search in the table header.
- debounce={0} sends every key (a small local list).
- Opening a row (useDetailParam().open, openDetail) or a filter chip inside the debounce sends the pending text first, onto the list's history entry: Back keeps the query, no need for debounce={0}. Text typed before a navigation to another route is dropped. This needs an onChange that writes the URL at once: useFilterParams().setParams({ q: v }, "replace"). router.replace, nuqs or state + an effect still land after the push.
- Where the page's one filter is shown in full (`<FilterChipRow inline>`, #385), `config` holds only the sort: a sort-only `OptionSheet` with `config.label` (not `FilterSheet`, whose "Xoá lọc" clears the row's filter), and no `config` without a sort.

<!-- GENERATED by scripts/build-docs.mjs from examples/search-pill/ and the types in src/ -->
