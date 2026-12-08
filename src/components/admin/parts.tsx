import Link from "next/link";
import { STATUS_LABEL, STATUS_STYLE, type NewsStatus } from "@/lib/roles";

// Server-safe presentational pieces for admin pages.

export function PageHeader({ title, description, actions }: { title: string; description?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-[1.6rem] font-bold leading-tight text-ink">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function StatusBadge({ status }: { status: NewsStatus }) {
  return <span className={`badge ${STATUS_STYLE[status] ?? "bg-slate-100 text-slate-700"}`}>{STATUS_LABEL[status] ?? status}</span>;
}

const FB_STYLE: Record<string, string> = {
  not_shared: "bg-slate-100 text-slate-600",
  pending: "bg-amber-100 text-amber-800",
  publishing: "bg-sky-100 text-sky-800",
  published: "bg-blue-100 text-blue-800",
  failed: "bg-red-100 text-red-700",
};
const FB_LABEL: Record<string, string> = { not_shared: "Not shared", pending: "Pending", publishing: "Publishing", published: "Published", failed: "Failed" };

export function FbBadge({ status, url, error }: { status: string; url?: string | null; error?: string | null }) {
  const badge = <span title={error ?? undefined} className={`badge ${FB_STYLE[status] ?? FB_STYLE.not_shared}`}>FB: {FB_LABEL[status] ?? status}</span>;
  return url ? <a href={url} target="_blank" rel="noopener noreferrer" className="hover:opacity-80">{badge}</a> : badge;
}

export function Card({ title, actions, children, className = "", padded = true }: { title?: React.ReactNode; actions?: React.ReactNode; children: React.ReactNode; className?: string; padded?: boolean }) {
  return (
    <section className={`card ${className}`}>
      {(title || actions) && (
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5">
          {title && <h2 className="text-[0.95rem] font-bold text-ink">{title}</h2>}
          {actions}
        </div>
      )}
      <div className={padded ? "p-5" : ""}>{children}</div>
    </section>
  );
}

export function EmptyRow({ colSpan, children }: { colSpan: number; children: React.ReactNode }) {
  return (
    <tr>
      <td colSpan={colSpan} className="!py-12 text-center text-sm text-muted">{children}</td>
    </tr>
  );
}

export function FilterTabs({ tabs, active }: { tabs: { href: string; label: string; count?: number; key: string }[]; active: string }) {
  return (
    <div className="no-scrollbar -mx-1 mb-4 flex gap-1 overflow-x-auto border-b border-line px-1">
      {tabs.map((t) => (
        <Link
          key={t.key}
          href={t.href}
          className={`relative whitespace-nowrap px-3 py-2.5 text-sm font-semibold ${t.key === active ? "text-ink after:absolute after:inset-x-2 after:-bottom-px after:h-0.5 after:bg-brand" : "text-muted hover:text-ink"}`}
        >
          {t.label}
          {t.count !== undefined && <span className="ml-1.5 rounded-full bg-surface px-1.5 py-0.5 text-[11px] text-muted">{t.count}</span>}
        </Link>
      ))}
    </div>
  );
}

export function AdminPagination({ page, pages, href }: { page: number; pages: number; href: (p: number) => string }) {
  if (pages <= 1) return null;
  return (
    <div className="mt-4 flex items-center justify-between text-sm">
      {page > 1 ? <Link className="btn btn-sm" href={href(page - 1)}>← Previous</Link> : <span />}
      <span className="text-muted">Page {page} of {pages}</span>
      {page < pages ? <Link className="btn btn-sm" href={href(page + 1)}>Next →</Link> : <span />}
    </div>
  );
}

export const fmtDate = (iso: string | null | undefined, time = true) =>
  iso
    ? new Date(iso).toLocaleString("en-GB", { timeZone: "Asia/Kathmandu", day: "numeric", month: "short", year: "numeric", ...(time ? { hour: "2-digit", minute: "2-digit" } : {}) })
    : "—";

export const fmtNum = (n: number | null | undefined) => (n ?? 0).toLocaleString("en-IN");
