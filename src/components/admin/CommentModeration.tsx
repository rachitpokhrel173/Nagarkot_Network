"use client";
import { useState } from "react";
import { deleteComments, moderateComments, purgeRejectedComments } from "@/app/admin/_actions/engagement";
import { ConfirmButton, Notice, useAction } from "./ui";

export type CommentRow = { id: number; author_name: string; body: string; status: string; created_at: string; news: { title: string; href: string; editHref: string } | null };

export function CommentModeration({ rows, canDelete, status }: { rows: CommentRow[]; canDelete: boolean; status: string }) {
  const [sel, setSel] = useState<Set<number>>(new Set());
  const { pending, result, run } = useAction();
  const ids = sel.size ? [...sel] : [];
  const act = (s: "approved" | "rejected" | "spam" | "pending", list = ids) => run(() => moderateComments(list, s), { onOk: () => setSel(new Set()) });
  const toggle = (id: number) => setSel((x) => { const n = new Set(x); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  return (
    <div className="space-y-3">
      <Notice result={result} />
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={rows.length > 0 && sel.size === rows.length} onChange={() => setSel(sel.size === rows.length ? new Set() : new Set(rows.map((r) => r.id)))} /> Select all
        </label>
        {sel.size > 0 && (
          <>
            <span className="text-muted">{sel.size} selected:</span>
            {status !== "approved" && <button type="button" className="btn btn-sm" disabled={pending} onClick={() => act("approved")}>Approve</button>}
            {status !== "rejected" && <button type="button" className="btn btn-sm" disabled={pending} onClick={() => act("rejected")}>Reject</button>}
            {status !== "spam" && <button type="button" className="btn btn-sm" disabled={pending} onClick={() => act("spam")}>Spam</button>}
            {canDelete && <ConfirmButton question={`Delete ${sel.size}?`} onConfirm={() => run(() => deleteComments(ids), { onOk: () => setSel(new Set()) })}>Delete</ConfirmButton>}
          </>
        )}
        {canDelete && (status === "rejected" || status === "spam") && rows.length > 0 && (
          <span className="ml-auto">
            <ConfirmButton question="Delete all rejected and spam comments?" onConfirm={() => run(() => purgeRejectedComments())}>Delete all rejected &amp; spam</ConfirmButton>
          </span>
        )}
      </div>
      {rows.length === 0 && <div className="card p-10 text-center text-sm text-muted">Nothing here.</div>}
      <ul className="space-y-3">
        {rows.map((c) => (
          <li key={c.id} className={`card flex gap-3 p-4 ${sel.has(c.id) ? "border-brand" : ""}`}>
            <input type="checkbox" className="mt-1" aria-label={`Select comment by ${c.author_name}`} checked={sel.has(c.id)} onChange={() => toggle(c.id)} />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline gap-x-2 text-sm">
                <strong>{c.author_name}</strong>
                <span className="text-xs text-muted">{new Date(c.created_at).toLocaleString("en-GB", { timeZone: "Asia/Kathmandu", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
                {c.news && <span className="text-xs text-muted">on <a href={c.news.href} target="_blank" className="underline">{c.news.title}</a></span>}
              </div>
              <p className="mt-1.5 whitespace-pre-line break-words text-[0.95rem] leading-relaxed">{c.body}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {c.status !== "approved" && <button type="button" className="btn-primary btn-sm" disabled={pending} onClick={() => act("approved", [c.id])}>Approve</button>}
                {c.status !== "rejected" && <button type="button" className="btn btn-sm" disabled={pending} onClick={() => act("rejected", [c.id])}>{c.status === "approved" ? "Unpublish" : "Reject"}</button>}
                {c.status !== "spam" && <button type="button" className="btn-ghost btn-sm" disabled={pending} onClick={() => act("spam", [c.id])}>Spam</button>}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
