"use client";

import { useState } from "react";
import {
  Alert,
  Badge,
  BarChart,
  Button,
  Card,
  DonutChart,
  EmptyState,
  ErrorState,
  Forbidden,
  Item,
  ItemGroup,
  KpiCard,
  Menu,
  Page,
  RefreshButton,
  SkeletonGrid,
  SkeletonRows,
  toast,
} from "@semi/ui";
import { useShowcase } from "./context";
import { CHANNEL, money, STATUS, WEEKS, type OrderStatus } from "./data";
import { Region } from "./Region";

const STATES = [
  { key: "data", label: "Có dữ liệu" },
  { key: "loading", label: "Đang tải" },
  { key: "empty", label: "Chưa có dữ liệu" },
  { key: "stale", label: "Lỗi khi làm mới" },
  { key: "error", label: "Lỗi toàn trang" },
  { key: "forbidden", label: "Không có quyền" },
] as const;
type State = (typeof STATES)[number]["key"];

export default function ShowcaseOverview() {
  const { orders, createOrder } = useShowcase();
  const [state, setState] = useState<State>("data");
  const retry = () => setState("data");
  const count = (s: OrderStatus) => orders.filter((o) => o.status === s).length;
  const week = WEEKS[WEEKS.length - 1];

  let body: React.ReactNode;
  if (state === "loading")
    body = (
      <>
        <SkeletonGrid count={3} label="Đang tải số liệu" />
        <SkeletonRows count={4} label="Đang tải đơn hàng" />
      </>
    );
  else if (state === "empty")
    body = <EmptyState variant="first-use" icon="bag" title="Chưa có đơn hàng nào" action={<Button variant="primary" icon="plus" onClick={createOrder}>Tạo đơn đầu tiên</Button>} />;
  else if (state === "error") body = <ErrorState title="Không tải được số liệu" onRetry={retry} />;
  else if (state === "forbidden") body = <Forbidden homeHref="/demo/showcase/" />;
  else
    body = (
      <>
        {state === "stale" && (
          <Alert tone="danger" title="Không làm mới được, đang xem số liệu lúc 08:00" action={<Button onClick={retry}>Thử lại</Button>} />
        )}
        <Region n={3}>
          <div className="grid gap-group @2xl:grid-cols-[2fr_1fr_1fr]">
            <KpiCard featured label="Doanh thu tuần này" value={`${week.web + week.counter} tr ₫`} sub="+12% so với tuần trước" tone="good" />
            <KpiCard label="Đơn chờ xử lý" value={String(count("pending"))} sub="+2 so với hôm qua" />
            <KpiCard label="Mặt hàng sắp hết" value="3" sub="Cần nhập trong 2 ngày" icon="alert" />
          </div>
        </Region>
        <Region n={4}>
          <div className="grid gap-group @4xl:grid-cols-[2fr_1fr]">
            <Card className="flex flex-col gap-stack">
              <h2 className="text-lead font-title text-strong">Doanh thu theo kênh</h2>
              <BarChart
                stacked
                label="Doanh thu theo kênh, 8 tuần (triệu ₫)"
                data={WEEKS}
                index="week"
                series={[
                  { key: "web", label: CHANNEL.web },
                  { key: "counter", label: CHANNEL.counter },
                ]}
                format={(v) => `${v} tr ₫`}
              />
            </Card>
            <Card className="flex flex-col gap-stack">
              <h2 className="text-lead font-title text-strong">Đơn theo trạng thái</h2>
              <DonutChart label="Đơn theo trạng thái" centerLabel="Tổng đơn" data={(Object.keys(STATUS) as OrderStatus[]).map((s) => ({ label: STATUS[s].label, value: count(s) }))} />
            </Card>
          </div>
        </Region>
        <Region n={5}>
          <ItemGroup label="Đơn mới nhất" showLabel>
            {orders.slice(0, 5).map((o) => (
              <Item
                key={o.id}
                title={o.id}
                description={o.customer}
                meta={money(o.total)}
                actions={
                  <Badge tone={STATUS[o.status].tone} size="sm">
                    {STATUS[o.status].label}
                  </Badge>
                }
                href={`/demo/showcase/orders/?open=${o.id}`}
              />
            ))}
          </ItemGroup>
        </Region>
      </>
    );

  return (
    <Page
      title="Tổng quan"
      actions={
        <>
          <RefreshButton onRefresh={() => new Promise<void>((done) => setTimeout(() => (retry(), toast.success("Đã cập nhật số liệu"), done()), 600))} />
          <Region n={6}>
            <Menu
              label="Trạng thái màn hình"
              trigger={<Button variant="ghost" iconOnly icon="more" aria-label="Trạng thái màn hình" />}
              items={STATES.map((s) => ({ label: s.label, checked: state === s.key, onSelect: () => setState(s.key) }))}
            />
          </Region>
          {state !== "empty" && state !== "forbidden" && (
            <Button variant="inverse" icon="plus" onClick={createOrder}>
              Tạo đơn
            </Button>
          )}
        </>
      }
    >
      <div className="flex flex-col gap-section">{body}</div>
    </Page>
  );
}
