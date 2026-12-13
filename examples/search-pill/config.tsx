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
