"use client";

// `FilterChipRow inline` (#385) as an app mounts it: URL state, outside Suspense, one StickyContextBar per case.
import { useState } from "react";
import "../text-size/text-size.css";
import { FilterChipRow, useFilterParams, useListSelection } from "../../../../src/FilterChipRow";
import type { FilterSpec } from "../../../../src/filterParams";
import { SearchPill, StickyContextBar } from "../../../../src/SearchPill";

const list = (n: number, label: string) => Array.from({ length: n }, (_, i) => ({ value: `v${i + 1}`, label: `${label} ${i + 1}` }));
const ALL = { value: "all", label: "Tất cả" };

const CASES: { id: string; spec: FilterSpec; sort?: boolean }[] = [
  { id: "seg", sort: true, spec: { key: "seg", label: "Trạng thái", kind: "single", clearValue: "all", options: [ALL, { value: "new", label: "Mới" }, { value: "packing", label: "Đóng gói" }, { value: "done", label: "Đã giao" }] } },
  { id: "one", spec: { key: "one", label: "Kho", kind: "single", clearValue: "all", options: [ALL, ...list(8, "Kho")] } },
  { id: "multi", spec: { key: "multi", label: "Kênh", options: list(6, "Kênh") } },
  { id: "ten", spec: { key: "ten", label: "Ca", options: list(10, "Ca") } },
  { id: "over", spec: { key: "over", label: "Vùng", options: list(11, "Vùng") } },
];

function Case({ id, spec, sort }: (typeof CASES)[number]) {
  const f = useFilterParams([spec], { prefix: `${id}.`, sort: sort ? { param: `${id}-sort`, defaultSort: { key: "id", dir: "asc" }, options: [{ value: "id.asc", label: "Mã đơn" }, { value: "total.desc", label: "Giá trị cao" }] } : undefined });
  const sel = useListSelection();
  const [q, setQ] = useState("");
  return (
    <section data-testid={id} className="min-w-0">
      <StickyContextBar pin={false} label={`Lọc ${id}`}>
        <SearchPill value={q} onChange={setQ} label={`Tìm ${id}`} />
        <FilterChipRow
          inline
          filters={f.filters}
          onChange={f.onChange}
          onClear={f.onClear}
          sort={sort ? f.sortDef : undefined}
          selection={sort ? { active: sel.active, selected: sel.selected, onEnter: sel.enter, onExit: sel.exit } : undefined}
        />
      </StickyContextBar>
    </section>
  );
}

export default function InlineFilterPage() {
  return (
    <main className="flex flex-col gap-6 px-4 sm:px-6 py-4">
      {CASES.map((c) => (
        <Case key={c.id} {...c} />
      ))}
    </main>
  );
}
