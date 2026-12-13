// app/(app)/loading.tsx: Next.js shows it inside the layout, so the shell stays and only the content pulses.
import { PageSkeleton } from "@semi/ui";

export default function Loading() {
  return <PageSkeleton />;
}
