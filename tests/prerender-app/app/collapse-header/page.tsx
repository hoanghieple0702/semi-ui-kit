"use client";

// Page collapseHeader (#367) in server HTML: a fixed page whose panel scrolls alone. The prerender spec checks the HTML
// (nothing collapsed, the show-header control hidden) and that it hydrates and collapses without a mismatch.
import React from "react";
import { AppShell, Button, Page } from "@semi/ui";
import "../text-size/text-size.css";

export default function CollapseHeaderPage() {
  return (
    <AppShell flush page="fixed" productName="Semi" sections={[{ items: [{ id: "orders", label: "Đơn hàng", icon: "bag" }] }]} activeId="orders">
      <Page layout="work" fixed collapseHeader title="Đơn hàng" intro="Các đơn đang xử lý" actions={<Button>Làm mới</Button>}>
        <section data-testid="panel" aria-label="Danh sách" className="min-h-0 flex-1 overflow-y-auto" data-reader-list="">
          {Array.from({ length: 60 }, (_, i) => (
            <p key={i} className="p-3">
              Dòng {i + 1}
            </p>
          ))}
        </section>
      </Page>
    </AppShell>
  );
}
