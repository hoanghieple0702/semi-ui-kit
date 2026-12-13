"use client";

import { Badge, cn } from "@semi/ui";
import { useShowcase } from "./context";

/** One numbered region of the page: the legend (the "Luật" drawer) scrolls to it by this number. */
export function Region({ n, className, children }: { n: number; className?: string; children: React.ReactNode }) {
  const { marks } = useShowcase();
  return (
    <div data-region={n} className={cn("relative rounded-card outline-focus", className)}>
      {marks && (
        <span aria-hidden className="pointer-events-none absolute -top-2 -left-4 z-sticky">
          <Badge size="sm">{n}</Badge>
        </span>
      )}
      {children}
    </div>
  );
}
