import type { Metadata } from "next";

export const metadata: Metadata = {
  title: { default: "Newsroom", template: "%s | Newsroom — नगरकोट नेटवर्क" },
  robots: { index: false, follow: false },
};

export default function AdminRoot({ children }: LayoutProps<"/admin">) {
  return <div className="admin-ui min-h-screen bg-surface text-ink">{children}</div>;
}
