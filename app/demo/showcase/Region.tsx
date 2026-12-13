"use client";

import { Badge, cn } from "@semi/ui";
import { useShowcase } from "./context";

/** One numbered region of the page: the legend (the "Luật" drawer) scrolls to it by this number. */
/** `inside`: the region sits in a scrolling box, which would cut off a marker (and an outline) drawn outside it. */
export function Region({ n, inside, className, children }: { n: number; inside?: boolean; className?: string; children: React.ReactNode }) {
  const { marks } = useShowcase();
  return (
    <div data-region={n} data-region-inside={inside || undefined} className={cn("relative rounded-card outline-focus", className)}>
      {marks && (
        <span aria-hidden className={cn("pointer-events-none absolute z-sticky", inside ? "top-2 left-3" : "-top-2 -left-4")}>
          <Badge size="sm">{n}</Badge>
        </span>
      )}
      {children}
    </div>
  );
}
