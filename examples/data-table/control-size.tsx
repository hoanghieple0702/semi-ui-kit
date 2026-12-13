"use client";

import { Button, DataTable, type DataTableColumn } from "@semi/ui";

type Printer = { id: string; name: string; hours: number };
const ROWS: Printer[] = [
  { id: "1", name: "Máy 01", hours: 128 },
  { id: "2", name: "Máy 02", hours: 74 },
];
const COLUMNS: DataTableColumn<Printer>[] = [
  { key: "name", header: "Tên máy", sortable: true },
  { key: "hours", header: "Giờ in", numeric: true, sortable: true },
  { key: "actions", header: "Thao tác", cell: (r) => <Button size="sm" iconOnly icon="edit" aria-label={`Sửa ${r.name}`} /> },
];

export default function DataTableControlSize() {
  return <DataTable label="Máy in" rows={ROWS} columns={COLUMNS} getRowId={(r) => r.id} controlSize="small" />;
}
