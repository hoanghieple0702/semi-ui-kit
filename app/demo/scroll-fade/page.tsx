"use client";

import { useState } from "react";
import { Button, Popover, ScrollArea } from "../../../src";
import { scrollFade } from "../../../src/scrollFade";

// Scroller fixtures for tests/scroll-fade.spec.ts (the overlay fade, #369): a popover (fixed, z-indexed), a space-y list
// in a parent whose first-child rule must not move, and the same scroller in a right-to-left box.
const ROWS = Array.from({ length: 30 }, (_, i) => i + 1);

export default function ScrollFadeDemo() {
  const [open, setOpen] = useState(true);
  return (
    <main className="p-6 flex flex-col gap-6">
      <Popover label="Danh sách dài" open={open} onOpenChange={setOpen} trigger={<Button size="sm">Mở</Button>}>
        <ul data-test="popover-rows" className="space-y-1">
          {ROWS.map((n) => (
            <li key={n} className="h-8 bg-panel-4 px-2 flex items-center text-ui">Dòng {n}</li>
          ))}
        </ul>
      </Popover>
      <div data-test="parent" className="flex flex-col gap-2 [&>:first-child]:bg-accent">
        <ScrollArea label="Danh sách" className="h-48 bg-panel">
          <div data-test="plain" className="space-y-2 p-3">
            {ROWS.map((n) => (
              <div key={n} className="h-8 bg-panel-4 px-2 flex items-center text-ui">Dòng {n}</div>
            ))}
          </div>
        </ScrollArea>
      </div>
      <div className="grid grid-cols-3 gap-3">
        <div ref={scrollFade} data-test="flex" className="h-40 overflow-y-auto bg-panel flex flex-col gap-2 p-3 pb-6">
          {ROWS.map((n) => <div key={n} className="h-8 shrink-0 bg-panel-4">Dòng {n}</div>)}
        </div>
        <div ref={scrollFade} data-test="grid" className="h-40 overflow-y-auto bg-panel grid p-3">
          {ROWS.map((n) => <div key={n} className="h-8 bg-panel-4">Dòng {n}</div>)}
        </div>
        <div ref={scrollFade} data-test="footer" data-fade-inset="" className="h-40 overflow-y-auto bg-panel flex flex-col pb-4 after:content-['']">
          {ROWS.map((n) => <div key={n} className="h-8 shrink-0 bg-panel-4">Dòng {n}</div>)}
          <div className="sticky bottom-0 h-10 bg-panel-4 mt-auto">Chân trang</div>
        </div>
      </div>
      <div dir="rtl" data-test="rtl">
        <ScrollArea label="Danh sách RTL" className="h-48 bg-panel">
          <div className="flex flex-col gap-1 p-3">
            {ROWS.map((n) => (
              <div key={n} className="h-8 bg-panel-4 px-2 flex items-center text-ui">Dòng {n}</div>
            ))}
          </div>
        </ScrollArea>
      </div>
    </main>
  );
}
