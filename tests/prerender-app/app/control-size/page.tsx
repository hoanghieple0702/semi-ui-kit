"use client";

// Control size tiers (#383): regions, a density default, popups under a small product default. The test sets the
// attributes on <html>.
import { useState } from "react";
import { Button, ChatPanel, ConfirmHost, CustomSelect, DataTable, DetailOverlay, FilterPanel, Input, Menu, Modal, SegmentedControl, TaskHost, TD, TR, TBody, Table, confirmDialog, startTask, type DataTableColumn } from "@semi/ui";
import "../text-size/text-size.css";

type Row = { id: string; name: string };
const ROWS: Row[] = [{ id: "1", name: "Lan" }, { id: "2", name: "Minh" }];
const COLS: DataTableColumn<Row>[] = [
  { key: "name", header: "Tên" },
  { key: "act", header: "Thao tác", cell: (r) => <Button size="sm" iconOnly icon="edit" aria-label={`Sửa ${r.name}`} /> },
];

function Bar({ id }: { id: string }) {
  return (
    <div data-testid={id} className="flex items-center gap-2">
      <Input aria-label={`${id} tìm`} defaultValue="abc" />
      <Button>Lưu</Button>
      <Button size="sm">Nhỏ</Button>
      <Button size="lg">Lớn</Button>
      <SegmentedControl label={`${id} chế độ`} value="a" onChange={() => {}} options={[{ key: "a", label: "Một" }, { key: "b", label: "Hai" }]} />
      <span className="text-ui">Chữ</span>
    </div>
  );
}

export default function Page() {
  const [value, setValue] = useState("a");
  const [open, setOpen] = useState(false);
  const [layer, setLayer] = useState<"chat" | "filters" | "detail" | null>(null);
  const close = () => setLayer(null);
  return (
    <main className="flex flex-col gap-group p-4">
      <Bar id="unset" />
      {/* the two 24px sizes: fixed px under every density (#406) */}
      <div data-testid="mini" className="flex items-center gap-2">
        <Button size="xs">Mini</Button>
        <Button size="pill">Viên</Button>
        <Button size="xs" iconOnly icon="edit" aria-label="Sửa mini" />
      </div>
      {(["small", "regular", "large"] as const).map((size) => (
        <div key={size} data-control-size={size}>
          <Bar id={size} />
        </div>
      ))}
      <div data-control-size="regular">
        <div data-density="compact">
          <Bar id="regular-compact" />
        </div>
      </div>
      <div data-control-size="small">
        <div data-control-size="regular">
          <Bar id="small-regular" />
        </div>
      </div>
      {(["small", "regular", "large"] as const).map((size) => (
        <section key={size} data-testid={`table-${size}`}>
          <DataTable label={`bảng ${size}`} rows={ROWS} columns={COLS} getRowId={(r) => r.id} controlSize={size} />
        </section>
      ))}
      <div data-control-size="small" data-testid="own">
        <Table>
          <TBody>
            <TR>
              <TD className="h-12">h-12</TD>
            </TR>
          </TBody>
        </Table>
      </div>
      <div data-control-size="small" data-testid="popups" className="flex gap-2">
        <Menu label="Việc khác" items={[{ label: "Sao chép", onSelect: () => {} }]} />
        <CustomSelect aria-label="Chọn" value={value} onChange={setValue} options={[{ value: "a", label: "Một" }]} />
        <Button onClick={() => setOpen(true)}>Mở hộp</Button>
      </div>
      <div data-control-size="small" data-testid="dialogs" className="flex gap-2">
        <Button onClick={() => void confirmDialog({ title: "Hỏi" })}>ConfirmHost</Button>
        <Button onClick={() => startTask({ label: "Việc", onCancel: () => {} })}>TaskHost</Button>
        <Button onClick={() => setLayer("chat")}>ChatPanel</Button>
        <Button onClick={() => setLayer("filters")}>FilterPanel</Button>
        <Button onClick={() => setLayer("detail")}>DetailOverlay</Button>
      </div>
      <ConfirmHost />
      <TaskHost />
      {layer === "chat" && (
        <ChatPanel title="Chat" placement="screen" shown onClose={close}>
          <p className="text-ui">Nội dung</p>
        </ChatPanel>
      )}
      <FilterPanel open={layer === "filters"} onClose={close} filters={[]} onChange={() => {}} onClear={close} />
      <DetailOverlay open={layer === "detail"} onClose={close} title="Chi tiết">
        <p className="text-ui">Nội dung</p>
      </DetailOverlay>
      <Modal open={open} onClose={() => setOpen(false)} title="Hộp" footer={<Button>Xong</Button>}>
        <span className="text-ui">Nội dung</span>
      </Modal>
    </main>
  );
}
