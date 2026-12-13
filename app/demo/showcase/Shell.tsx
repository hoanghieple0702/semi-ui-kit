"use client";

import { Suspense, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AppShell, Button, toast, useRegisterCommands, type CommandItem, type ShellNavSection } from "@semi/ui";
import { CreateOrder } from "./CreateOrder";
import { ShowcaseContext } from "./context";
import { ORDERS } from "./data";
import { Legend } from "./Legend";
import { routeOf } from "./rules";

const ROOT = "/demo/showcase/";
const PLACES = [
  { id: "overview", label: "Tổng quan", shortLabel: "Tổng", icon: "grid", href: ROOT },
  { id: "orders", label: "Đơn hàng", shortLabel: "Đơn", icon: "bag", href: `${ROOT}orders/` },
  { id: "inbox", label: "Hộp thư", shortLabel: "Thư", icon: "inbox", href: `${ROOT}inbox/` },
  { id: "assistant", label: "Trợ lý", shortLabel: "AI", icon: "sparkles", href: `${ROOT}assistant/` },
  { id: "settings", label: "Cấu hình", shortLabel: "Cài đặt", icon: "settings", href: `${ROOT}settings/` },
] as const;
const SECTIONS: ShellNavSection[] = [{ items: [...PLACES] }];

/** The showcase product's frame: one shell, one palette, one create form for every screen (app/demo/showcase/layout.tsx). */
export function Shell({ children }: { children: React.ReactNode }) {
  const route = routeOf(usePathname());
  const router = useRouter();
  const [orders, setOrders] = useState(ORDERS);
  const [creating, setCreating] = useState(false);
  const [legend, setLegend] = useState(false);
  const [marks, setMarks] = useState(true);
  const place = [...PLACES].reverse().find((p) => route.startsWith(p.href)) ?? PLACES[0];
  const value = useMemo(() => ({ orders, setOrders, createOrder: () => setCreating(true), marks }), [orders, marks]);

  const commands = useMemo<CommandItem[]>(
    () => [
      { id: "new-order", label: "Tạo đơn", group: "Hành động", icon: "plus", tone: "emerald", onSelect: () => setCreating(true) },
      { id: "rules", label: "Xem luật trên màn hình này", group: "Hành động", icon: "fileText", onSelect: () => setLegend(true) },
      ...PLACES.map((p) => ({ id: p.id, label: p.label, group: "Đi tới", icon: p.icon, href: p.href, onSelect: () => router.push(p.href) })),
    ],
    [router],
  );
  useRegisterCommands(commands);

  return (
    <ShowcaseContext.Provider value={value}>
      <AppShell
        // only the mailbox and the assistant workspace fill the screen; every other page scrolls as one (§0 Core 10)
        page={place.id === "inbox" || place.id === "assistant" ? "fixed" : "scroll"}
        productName="Kho Mây"
        logoIcon="package"
        sections={SECTIONS}
        activeId={place.id}
        mainAction={{ label: "Tạo đơn", icon: "plus", onClick: () => setCreating(true) }}
        tools={[
          {
            id: "notifications",
            label: "Thông báo",
            icon: "bell",
            count: 2,
            menu: [
              { label: "3 mặt hàng sắp hết", icon: "alert", onSelect: () => router.push(ROOT) },
              { label: "Thư mới từ Tiệm Lá Xanh", icon: "mail", onSelect: () => router.push(`${ROOT}inbox/`) },
            ],
          },
          { id: "docs", label: "Tài liệu Semi", icon: "external", href: "/components/" },
        ]}
        header={{
          actions: (
            <Button variant="ghost" icon="fileText" onClick={() => setLegend(true)}>
              Luật
            </Button>
          ),
          account: {
            name: "Người Dùng Mẫu",
            detail: "Kho trung tâm",
            items: [{ label: "Cấu hình", icon: "settings", onSelect: () => router.push(`${ROOT}settings/`) }],
            onSignOut: () => toast.info("Bản mẫu: không có phiên đăng nhập"),
          },
        }}
      >
        {/* the pages read the query string (filters, ?open=, ?tab=) */}
        <Suspense>{children}</Suspense>
      </AppShell>
      <Legend open={legend} onClose={() => setLegend(false)} route={route} marks={marks} onMarks={setMarks} />
      <CreateOrder
        open={creating}
        onClose={() => setCreating(false)}
        nextId={`KM-${2081 + orders.length - ORDERS.length}`}
        onCreate={(order) => setOrders((list) => [order, ...list])}
      />
    </ShowcaseContext.Provider>
  );
}
