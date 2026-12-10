"use client";
import Link from "next/link";
import { cancelFacebookShare, retryFacebook } from "@/app/admin/_actions/facebook";
import { Notice, useAction } from "./ui";

export type PubRow = {
  news_id: number; title: string; status: string; post_type: string; share_after: string | null; fb_post_url: string | null;
  attempts: number; last_attempt_at: string | null; last_error: string | null; created_at: string; updated_at: string;
};

const STYLE: Record<string, string> = { pending: "bg-amber-100 text-amber-800", publishing: "bg-sky-100 text-sky-800", published: "bg-blue-100 text-blue-800", failed: "bg-red-100 text-red-700" };
const fmt = (iso: string | null) => (iso ? new Date(iso).toLocaleString("en-GB", { timeZone: "Asia/Kathmandu", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—");

export function FacebookLog({ rows }: { rows: PubRow[] }) {
  const { pending, result, run } = useAction();
  return (
    <div className="space-y-3">
      <Notice result={result} />
      <div className="card overflow-x-auto">
        <table className="table min-w-[640px]">
          <thead><tr><th>Article</th><th>Status</th><th>Type</th><th>Time</th><th className="text-right">Attempts</th><th /></tr></thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={6} className="!py-10 text-center text-muted">No Facebook shares yet.</td></tr>}
            {rows.map((r) => (
              <tr key={r.news_id}>
                <td className="max-w-md">
                  <Link href={`/admin/news/${r.news_id}`} className="line-clamp-2 font-semibold hover:text-brand">{r.title}</Link>
                  {r.status === "failed" && r.last_error && <p className="mt-1 text-xs text-red-700">{r.last_error}</p>}
                </td>
                <td><span className={`badge ${STYLE[r.status] ?? ""}`}>{r.status[0].toUpperCase() + r.status.slice(1)}</span></td>
                <td className="text-xs capitalize">{r.post_type}</td>
                <td className="whitespace-nowrap text-xs text-muted">
                  {r.status === "pending" ? <>Due {r.share_after ? fmt(r.share_after) : "now"}</> : r.status === "published" ? fmt(r.last_attempt_at ?? r.updated_at) : fmt(r.last_attempt_at)}
                </td>
                <td className="text-right tabular-nums">{r.attempts}</td>
                <td className="whitespace-nowrap text-right">
                  {r.fb_post_url && <a href={r.fb_post_url} target="_blank" rel="noopener noreferrer" className="btn-ghost btn-sm">Open post ↗</a>}
                  {r.status === "failed" && <button type="button" className="btn btn-sm" disabled={pending} onClick={() => run(() => retryFacebook(r.news_id))}>Retry</button>}
                  {(r.status === "failed" || r.status === "pending") && <button type="button" className="btn-ghost btn-sm" disabled={pending} onClick={() => run(() => cancelFacebookShare(r.news_id))}>Cancel</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
