"use client";

import { FilterChipRow, useFilterParams } from "@semi/ui";

const CHANNELS = [
  { value: "web", label: "Website" },
  { value: "shopee", label: "Shopee" },
  { value: "lazada", label: "Lazada" },
  { value: "tiktok", label: "TikTok" },
  { value: "store", label: "Cửa hàng" },
  { value: "phone", label: "Điện thoại" },
];
const DAYS = ["Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7", "CN"];

export default function FilterChipRowInlineChips() {
  // multi-select: one toggle chip per option (?c.channel=web&c.channel=shopee); "Xoá lọc" is the "all" state
  const channel = useFilterParams([{ key: "channel", label: "Kênh bán", options: CHANNELS }], { prefix: "c." });
  // one of 6 to 10: a single-select chip row with the "Tất cả" chip first
  const day = useFilterParams(
    [{ key: "day", label: "Ngày giao", kind: "single", clearValue: "all", options: [{ value: "all", label: "Tất cả" }, ...DAYS.map((label, i) => ({ value: String(i + 2), label }))] }],
    { prefix: "d." },
  );
  return (
    <div className="flex flex-col gap-4 w-full min-w-0">
      <FilterChipRow inline filters={channel.filters} onChange={channel.onChange} onClear={channel.onClear} />
      <FilterChipRow inline filters={day.filters} onChange={day.onChange} onClear={day.onClear} />
    </div>
  );
}
