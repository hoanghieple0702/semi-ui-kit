"use client";

import { useState } from "react";
import { Badge, Item, ItemGroup } from "@semi/ui";

export default function ItemLocked() {
  const [opened, setOpened] = useState("");
  return (
    <div className="max-w-lg space-y-2">
      <ItemGroup label="Bài học" showLabel>
        <Item
          icon="check"
          title="Bài 1"
          description="Làm quen với màu sắc và tương phản"
          meta={<Badge size="sm">Đã học</Badge>}
          onClick={() => setOpened("Bài 1")}
        />
        <Item icon="block" title="Bài 2" description="Bố cục trang" aria-disabled disabledReason="Làm xong bài tập của Bài 1 để mở." onClick={() => setOpened("Bài 2")} />
        <Item
          icon="block"
          title="Bài 3"
          description="Chữ"
          meta={<Badge size="sm">Gói Pro</Badge>}
          aria-disabled
          disabledReason="Có trong gói Pro."
          href="#lesson-3"
        />
      </ItemGroup>
      <p role="status" className="text-ui text-muted">
        {opened ? `Đang mở: ${opened}` : "Chưa mở bài nào"}
      </p>
    </div>
  );
}
