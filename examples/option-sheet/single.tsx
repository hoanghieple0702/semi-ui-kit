"use client";

import { useState } from "react";
import { Button, OptionSheet } from "@semi/ui";

const SIZES = [
  { value: "all", label: "Tất cả" },
  { value: "s", label: "Nhỏ" },
  { value: "m", label: "Vừa" },
  { value: "l", label: "Lớn" },
];

/** One choice (`single`): a pick closes the sheet; `clearValue` is what shows while nothing is chosen. 5 options or fewer: no search, medium height. */
export default function OptionSheetSingle() {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Cỡ: {SIZES.find((o) => o.value === (selected[0] ?? "all"))?.label}</Button>
      <OptionSheet open={open} onClose={() => setOpen(false)} title="Cỡ" options={SIZES} selected={selected} onChange={setSelected} single clearValue="all" />
    </>
  );
}
