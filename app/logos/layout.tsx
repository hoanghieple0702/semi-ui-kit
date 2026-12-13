import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Logos — Semi Design System",
  description: "Searchable logos of Vietnamese banks, merchant brands and tech products for @semi/ui.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
