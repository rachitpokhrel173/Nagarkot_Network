import { Suspense } from "react";
import { AdminShell } from "@/components/admin/AdminShell";

// Every admin page reads the session, so the whole panel renders per request behind this boundary.
export const instant = false;

function Loading() {
  return (
    <div className="flex min-h-screen items-center justify-center text-sm text-muted">
      <span className="animate-pulse">Loading newsroom…</span>
    </div>
  );
}

export default function PanelLayout({ children }: LayoutProps<"/admin">) {
  return (
    <Suspense fallback={<Loading />}>
      <AdminShell>{children}</AdminShell>
    </Suspense>
  );
}
