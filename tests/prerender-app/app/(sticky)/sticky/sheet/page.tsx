"use client";

// The phone config sheet (FilterSheet), its option sheets (OptionSheet) and a form select on a phone (ds#379).
import React, { useState } from "react";
import { Button } from "../../../../../../src/Button";
import { CustomSelect } from "../../../../../../src/CustomSelect";
import { useFilterParams } from "../../../../../../src/FilterChipRow";
import { FilterSheet } from "../../../../../../src/FilterSheet";
import { Page } from "../../../../../../src/Page";
import type { FilterSpec } from "../../../../../../src/filterParams";

const COUNTRIES = ["Việt Nam", "Nhật Bản", "Hàn Quốc", "Thái Lan", "Singapore", "Đức", "Pháp", "Ý", "Tây Ban Nha"];

const SPECS = [
  { key: "status", label: "Trạng thái", options: [{ value: "open", label: "Đang xử lý" }, { value: "done", label: "Đã xong" }] },
  { key: "box", label: "Hộp thư", kind: "single" as const, clearValue: "all", options: [{ value: "all", label: "Tất cả" }, { value: "sales", label: "Bán hàng" }, { value: "billing", label: "Kế toán" }] },
  { key: "country", label: "Quốc gia", options: COUNTRIES.map((c, i) => ({ value: `c${i}`, label: c, count: i + 1, suggested: i < 2 })) },
  { key: "city", label: "Thành phố", kind: "single" as const, clearValue: "", options: Array.from({ length: 30 }, (_, i) => ({ value: `t${i}`, label: `Thành phố ${i + 1}` })) },
] as const satisfies readonly FilterSpec[];

export default function SheetPage() {
  const f = useFilterParams(SPECS, { sort: { defaultSort: { key: "id", dir: "asc" }, options: [{ value: "id.asc", label: "Mã tăng dần" }, { value: "total.desc", label: "Giá trị cao" }], allowedKeys: ["id", "total"] } });
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState("");
  return (
    <Page title="Sheet">
      <Button data-testid="open-config" aria-haspopup="dialog" onClick={() => setOpen(true)}>Cấu hình</Button>
      <output data-testid="form-value">{form}</output>
      <output data-testid="url-state">{f.params.toString()}</output>
      <CustomSelect aria-label="Quốc gia nhận" variant="field" value={form} onChange={setForm} options={COUNTRIES.map((c, i) => ({ value: `c${i}`, label: c }))} />
      <FilterSheet open={open} onClose={() => setOpen(false)} filters={f.filters} onChange={f.onChange} onClear={f.onClear} sort={f.sortDef} resultCount={12} />
    </Page>
  );
}
