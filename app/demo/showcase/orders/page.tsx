"use client";

import { useMemo, useState } from "react";
import {
  Badge,
  Button,
  confirmDelete,
  DataTable,
  DescriptionItem,
  DescriptionList,
  DetailOverlay,
  EmptyState,
  FilterChipRow,
  FilterPanel,
  Item,
  ItemGroup,
  Page,
  PhoneFilterBar,
  SearchPill,
  SegmentedControl,
  StickyContextBar,
  toast,
  useDetailParam,
  useFilterParams,
  useListSelection,
  type DataTableColumn,
  type FilterSpec,
  type ListSelection,
  type SortDef,
} from "@semi/ui";
import { useShowcase } from "../context";
import { CHANNEL, day, money, STATUS, type Order } from "../data";
import { Region } from "../Region";

type View = "open" | "done" | "all";
const IN_VIEW: Record<View, (o: Order) => boolean> = {
  open: (o) => o.status === "pending",
  done: (o) => o.status !== "pending",
  all: () => true,
};
const SPECS: (FilterSpec & { key: "channel" | "big" })[] = [
  { key: "channel", label: "Kênh bán", icon: "store", options: Object.entries(CHANNEL).map(([value, label]) => ({ value, label })) },
  { key: "big", label: "Trên 1 triệu", icon: "banknote", kind: "switch" },
];
const SORTS = [
  { value: "newest", label: "Mới nhất" },
  { value: "total", label: "Giá trị cao" },
  { value: "customer", label: "Tên khách" },
];

const badge = (o: Order) => <Badge tone={STATUS[o.status].tone}>{STATUS[o.status].label}</Badge>;
const COLUMNS: DataTableColumn<Order>[] = [
  { key: "id", header: "Mã đơn", cell: (o) => <span className="font-medium text-strong">{o.id}</span> },
  { key: "customer", header: "Khách hàng" },
  { key: "status", header: "Trạng thái", priority: 2, value: (o) => STATUS[o.status].label, cell: badge },
  { key: "date", header: "Ngày", priority: 3, cell: (o) => day(o.date) },
  { key: "total", header: "Tổng", numeric: true, cell: (o) => money(o.total) },
];

export default function ShowcaseOrders() {
  const { orders, setOrders, createOrder } = useShowcase();
  const f = useFilterParams(SPECS);
  const detail = useDetailParam();
  const sel = useListSelection();
  const [panel, setPanel] = useState(false);
  const q = f.params.get("q") ?? "";
  const view: View = (["done", "all"] as const).find((v) => v === f.params.get("view")) ?? "open";
  const setView = (v: View) => f.setParams({ view: v === "open" ? null : v });
  const [sortBy, setSortBy] = useState("newest");
  const sortDef: SortDef = { value: sortBy, onChange: setSortBy, options: SORTS };

  const rows = useMemo(() => {
    const needle = q.toLocaleLowerCase("vi");
    const list = orders.filter(
      (o) =>
        IN_VIEW[view](o) &&
        (!needle || `${o.id} ${o.customer}`.toLocaleLowerCase("vi").includes(needle)) &&
        (!f.values.channel.length || f.values.channel.includes(o.channel)) &&
        (!f.values.big.length || o.total > 1_000_000),
    );
    return [...list].sort((a, b) => (sortBy === "total" ? b.total - a.total : sortBy === "customer" ? a.customer.localeCompare(b.customer, "vi") : b.id.localeCompare(a.id)));
  }, [orders, q, view, f.values, sortBy]);
  const views: { key: View; label: string }[] = [
    { key: "open", label: "Chờ xử lý" },
    { key: "done", label: "Đã xử lý" },
    { key: "all", label: "Tất cả" },
  ];

  const openIndex = detail.openId ? rows.findIndex((r) => r.id === detail.openId) : -1;
  // a record linked from elsewhere (overview, palette) opens even when the current view hides it
  const openOrder = orders.find((o) => o.id === detail.openId) ?? null;

  /** Not dangerous (no data or money lost): runs at once and offers undo (§14c). */
  const complete = (ids: string[]) => {
    const before = orders;
    setOrders(orders.map((o) => (ids.includes(o.id) ? { ...o, status: "shipped" } : o)));
    toast.undo(`Đã chuyển ${ids.length} đơn sang giao hàng`, () => setOrders(before));
    sel.exit();
  };
  /** Dangerous (money): asks first, and still offers undo. */
  const remove = async (ids: string[]) => {
    if (!(await confirmDelete({ name: ids.length === 1 ? ids[0] : `${ids.length} đơn` }))) return;
    const before = orders;
    setOrders(orders.filter((o) => !ids.includes(o.id)));
    if (detail.openId && ids.includes(detail.openId)) detail.close();
    toast.undo(`Đã xoá ${ids.length === 1 ? `đơn ${ids[0]}` : `${ids.length} đơn`}`, () => setOrders(before));
    sel.exit();
  };

  const selection: ListSelection = {
    active: sel.active,
    selected: sel.selected,
    onEnter: sel.enter,
    onExit: sel.exit,
    primaryAction: { label: "Giao hàng", icon: "truck", onClick: complete },
    moreActions: (ids) => [{ label: "Xoá đã chọn", icon: "trash", danger: true, onSelect: () => void remove(ids) }],
  };
  const noResults = (
    <EmptyState
      variant="no-results"
      title="Không có đơn nào khớp"
      onClearFilters={() => {
        f.onClear();
        f.setParams({ q: null, view: "all" });
      }}
    />
  );

  return (
    <Page
      title="Đơn hàng"
      actions={
        <Region n={7}>
          <Button variant="inverse" icon="plus" onClick={createOrder}>
            Tạo đơn
          </Button>
        </Region>
      }
      toolbar={
        <StickyContextBar label="Tìm và lọc đơn hàng">
          <Region n={3}>
            <SearchPill
              value={q}
              onChange={(v) => f.setParams({ q: v || null }, "replace")}
              label="Tìm đơn hàng"
              placeholder="Tìm mã đơn, khách hàng…"
              focusKey="/"
            />
          </Region>
          <FilterChipRow
            className="max-md:hidden"
            leading={<SegmentedControl label="Trạng thái đơn" value={view} onChange={setView} options={views} />}
            filters={f.filters}
            onChange={f.onChange}
            onClear={f.onClear}
            sort={sortDef}
            selection={selection}
          />
          <PhoneFilterBar
            className="md:hidden"
            typeLabel={views.find((v) => v.key === view)?.label}
            typeItems={views.map((v) => ({ label: v.label, radio: true, checked: v.key === view, onSelect: () => setView(v.key) }))}
            activeCount={f.activeCount}
            onOpenFilters={() => setPanel(true)}
            filtersOpen={panel}
            sort={sortDef}
            selection={selection}
          />
        </StickyContextBar>
      }
    >
      <Region n={4}>
        {rows.length === 0 ? (
          noResults
        ) : (
          <>
            <div className="max-md:hidden">
              <DataTable
                label="Đơn hàng"
                rows={rows}
                columns={COLUMNS}
                getRowId={(o) => o.id}
                selectable
                selected={sel.selected}
                onSelectedChange={sel.setSelected}
                activeRowId={detail.openId}
                onRowClick={(o) => detail.open(o.id)}
                pageSize={10}
              />
            </div>
            <ItemGroup label="Danh sách đơn hàng" className="md:hidden">
              {rows.slice(0, 10).map((o) => (
                <Item
                  key={o.id}
                  title={o.id}
                  description={o.customer}
                  meta={money(o.total)}
                  selectable={sel.active}
                  checked={sel.isChecked(o.id)}
                  onCheckedChange={(on) => sel.toggle(o.id, on)}
                  selected={detail.openId === o.id}
                  onClick={() => detail.open(o.id)}
                />
              ))}
            </ItemGroup>
          </>
        )}
      </Region>

      <FilterPanel open={panel} onClose={() => setPanel(false)} filters={f.filters} onChange={f.onChange} onClear={f.onClear} sort={sortDef} resultCount={rows.length} />

      <DetailOverlay
        open={openOrder !== null}
        onClose={detail.close}
        title={openOrder ? `${openOrder.id} · ${openOrder.customer}` : ""}
        index={openIndex >= 0 ? openIndex : undefined}
        total={openIndex >= 0 ? rows.length : undefined}
        onPrev={openIndex > 0 ? () => detail.show(rows[openIndex - 1].id) : undefined}
        onNext={openIndex >= 0 && openIndex < rows.length - 1 ? () => detail.show(rows[openIndex + 1].id) : undefined}
      >
        {openOrder && (
          <div className="flex flex-col gap-group">
            <DescriptionList label="Chi tiết đơn" card={false}>
              <DescriptionItem term="Trạng thái">{badge(openOrder)}</DescriptionItem>
              <DescriptionItem term="Ngày đặt">{day(openOrder.date)}</DescriptionItem>
              <DescriptionItem term="Kênh bán">{CHANNEL[openOrder.channel]}</DescriptionItem>
              <DescriptionItem term="Điện thoại" numeric>
                {openOrder.phone}
              </DescriptionItem>
              <DescriptionItem term="Số kiện" numeric>
                {openOrder.items}
              </DescriptionItem>
              <DescriptionItem term="Tổng" numeric>
                {money(openOrder.total)}
              </DescriptionItem>
            </DescriptionList>
            <div className="flex flex-wrap gap-2">
              {openOrder.status === "pending" && (
                <Button variant="inverse" icon="truck" onClick={() => complete([openOrder.id])}>
                  Giao hàng
                </Button>
              )}
              <Button variant="ghost" icon="trash" onClick={() => void remove([openOrder.id])}>
                Xoá đơn
              </Button>
            </div>
          </div>
        )}
      </DetailOverlay>
    </Page>
  );
}
