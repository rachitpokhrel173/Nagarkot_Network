"use client";
import { Mail, Phone } from "lucide-react";
import { deleteMessage, setMessageStatus } from "@/app/admin/_actions/engagement";
import { ConfirmButton, Notice, useAction } from "./ui";

export type MessageRow = { id: number; name: string; email: string; phone: string | null; subject: string; message: string; status: "new" | "read" | "archived"; created_at: string };

export function MessageList({ rows, canDelete }: { rows: MessageRow[]; canDelete: boolean }) {
  const { pending, result, run } = useAction();
  if (!rows.length) return <div className="card p-10 text-center text-sm text-muted">No messages.</div>;
  return (
    <div className="space-y-3">
      <Notice result={result} />
      {rows.map((m) => (
        <details key={m.id} className="card group p-0" onToggle={(e) => { if ((e.target as HTMLDetailsElement).open && m.status === "new") run(() => setMessageStatus(m.id, "read"), { refresh: false }); }}>
          <summary className="flex cursor-pointer flex-wrap items-baseline gap-x-3 gap-y-1 px-5 py-4">
            {m.status === "new" && <span className="h-2 w-2 rounded-full bg-brand" aria-label="New" />}
            <strong className="text-ink">{m.subject}</strong>
            <span className="text-sm text-muted">{m.name}</span>
            <span className="ml-auto text-xs text-muted">{new Date(m.created_at).toLocaleString("en-GB", { timeZone: "Asia/Kathmandu", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}</span>
          </summary>
          <div className="space-y-3 border-t border-line px-5 py-4">
            <p className="whitespace-pre-line break-words leading-relaxed">{m.message}</p>
            <div className="flex flex-wrap gap-4 text-sm">
              <a href={`mailto:${m.email}?subject=${encodeURIComponent(`Re: ${m.subject}`)}`} className="inline-flex items-center gap-1.5 font-semibold text-ink underline"><Mail className="h-4 w-4" /> {m.email}</a>
              {m.phone && <a href={`tel:${m.phone}`} className="inline-flex items-center gap-1.5 underline"><Phone className="h-4 w-4" /> {m.phone}</a>}
            </div>
            <div className="flex flex-wrap gap-2">
              {m.status !== "archived" && <button type="button" className="btn btn-sm" disabled={pending} onClick={() => run(() => setMessageStatus(m.id, "archived"))}>Archive</button>}
              {m.status !== "new" && <button type="button" className="btn-ghost btn-sm" disabled={pending} onClick={() => run(() => setMessageStatus(m.id, "new"))}>Mark unread</button>}
              {canDelete && <ConfirmButton question="Delete this message?" onConfirm={() => run(() => deleteMessage(m.id))}>Delete</ConfirmButton>}
            </div>
          </div>
        </details>
      ))}
    </div>
  );
}
