import type { Metadata } from "next";
import { CommandPalette } from "../../../src/Command";
import { Shell } from "./Shell";

export const metadata: Metadata = { title: "Showcase · Semi Design System" };

/** A whole product on Semi, full screen (no docs shell): the rules in use, with a legend per screen. */
export default function ShowcaseLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <CommandPalette />
      <Shell>{children}</Shell>
    </>
  );
}
