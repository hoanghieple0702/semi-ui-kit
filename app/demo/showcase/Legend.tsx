"use client";

import { Badge, Button, Drawer, Item, ItemGroup, Switch } from "@semi/ui";
import { PAGE_RULES, SHELL_RULES, type Rule } from "./rules";

// classes the pointed-at region gets for a moment (listed here so Tailwind builds them)
const POINT = ["outline-2", "outline-solid"];

function pointAt(n: number) {
  const el = document.querySelector<HTMLElement>(`[data-region="${n}"]`);
  if (!el) return;
  el.scrollIntoView({ block: "nearest" });
  const marks = [...POINT, el.dataset.regionInside ? "-outline-offset-2" : "outline-offset-4"];
  el.classList.add(...marks);
  setTimeout(() => el.classList.remove(...marks), 2500);
}

/** The visible legend: every numbered region of this screen and the rules it exercises. */
export function Legend({ open, onClose, route, marks, onMarks }: { open: boolean; onClose: () => void; route: string; marks: boolean; onMarks: (on: boolean) => void }) {
  const group = (label: string, rules: Rule[]) => (
    <ItemGroup label={label} showLabel>
      {rules.map((r) => (
        <Item
          key={r.n}
          media={<Badge size="sm">{r.n}</Badge>}
          title={r.title}
          description={
            <>
              {r.text} <span className="text-chrome tabular-nums">{r.section}</span>
            </>
          }
          onClick={
            // only while the region is on the page: a state preview, an unsent chat or another tab has none
            open && typeof document !== "undefined" && document.querySelector(`[data-region="${r.n}"]`)
              ? () => {
                  onClose();
                  // after the drawer has left and given focus back
                  setTimeout(() => pointAt(r.n), 250);
                }
              : undefined
          }
        />
      ))}
    </ItemGroup>
  );
  return (
    <Drawer open={open} onClose={onClose} title="Luật trên màn hình này" footer={<Button onClick={onClose}>Đóng</Button>}>
      <div className="flex flex-col gap-group">
        <Switch checked={marks} onChange={onMarks} label="Số vùng trên trang" />
        {group("Trên trang", PAGE_RULES[route] ?? [])}
        {group("Mọi trang", SHELL_RULES)}
      </div>
    </Drawer>
  );
}
