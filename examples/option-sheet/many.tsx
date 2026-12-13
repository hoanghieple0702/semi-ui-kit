"use client";

import { useState } from "react";
import { Button, OptionSheet } from "@semi/ui";

const CITIES = Array.from({ length: 40 }, (_, i) => ({ value: `c${i}`, label: `Thành phố ${i + 1}`, suggested: i < 3 }));

/** More than 5 options: a search field (marks ignored, the match in bold) and "Gợi ý" above the list; it opens at large with a search, a long list at medium and grows when scrolled. */
export default function OptionSheetMany() {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<string[]>(["c1"]);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Thành phố: {selected.length || "Tất cả"}</Button>
      <OptionSheet open={open} onClose={() => setOpen(false)} title="Thành phố" options={CITIES} selected={selected} onChange={setSelected} />
    </>
  );
}
