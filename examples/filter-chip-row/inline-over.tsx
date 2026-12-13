"use client";

import { FilterChipRow, useFilterParams } from "@semi/ui";

const PROVINCES = ["Hà Nội", "Hải Phòng", "Quảng Ninh", "Thanh Hoá", "Nghệ An", "Huế", "Đà Nẵng", "Khánh Hoà", "Gia Lai", "Lâm Đồng", "Đồng Nai", "Cần Thơ"];

export default function FilterChipRowInlineOver() {
  // 12 options are too many to show: `inline` leaves the usual chip with its (searchable) popover
  const f = useFilterParams(
    [{ key: "province", label: "Tỉnh thành", icon: "mapPin", searchable: true, options: PROVINCES.map((label, i) => ({ value: `p${i + 1}`, label })) }],
    { prefix: "p." },
  );
  return <FilterChipRow inline className="w-full" filters={f.filters} onChange={f.onChange} onClear={f.onClear} />;
}
