"use client";
import { useState } from "react";
import { removeSubscriber, sendNewsletter } from "@/app/admin/_actions/engagement";
import { ConfirmButton, Notice, useAction } from "./ui";

export function NewsletterComposer({ articles, active }: { articles: { id: number; title: string }[]; active: number }) {
  const [subject, setSubject] = useState("");
  const [picked, setPicked] = useState<number[]>([]);
  const { pending, result, run } = useAction();
  const toggle = (id: number) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length >= 15 ? p : [...p, id]));
  return (
    <div className="space-y-3">
      <Notice result={result} sticky />
      <label className="block"><span className="label">Subject</span><input value={subject} onChange={(e) => setSubject(e.target.value)} className="input" maxLength={150} placeholder="आजका मुख्य समाचार" /></label>
      <fieldset>
        <legend className="label">Articles to include ({picked.length}/15)</legend>
        <ul className="max-h-64 space-y-1 overflow-y-auto rounded-lg border border-line p-2">
          {articles.map((a) => (
            <li key={a.id}>
              <label className="flex items-start gap-2 rounded px-2 py-1 text-sm hover:bg-surface">
                <input type="checkbox" className="mt-1" checked={picked.includes(a.id)} onChange={() => toggle(a.id)} />
                <span>{a.title}</span>
              </label>
            </li>
          ))}
        </ul>
      </fieldset>
      <ConfirmButton
        className="btn-brand"
        disabled={pending || subject.trim().length < 3 || picked.length === 0 || active === 0}
        question={`Email ${active.toLocaleString("en-IN")} subscribers now?`}
        confirmLabel="Send"
        onConfirm={() => run(() => sendNewsletter(subject, picked), { onOk: () => { setPicked([]); setSubject(""); } })}
      >
        {pending ? "Sending…" : `Send to ${active.toLocaleString("en-IN")} subscribers`}
      </ConfirmButton>
      <p className="hint">Each email has a one-click unsubscribe link. The result shows exactly how many were accepted by the email provider.</p>
    </div>
  );
}

export function SubscriberActions({ id, email }: { id: number; email: string }) {
  const { result, run } = useAction();
  return (
    <span className="inline-flex flex-col items-end gap-1">
      <ConfirmButton className="btn-ghost btn-sm text-red-700" question={`Remove ${email}?`} confirmLabel="Remove" onConfirm={() => run(() => removeSubscriber(id))}>Remove</ConfirmButton>
      {result && !result.ok && <span className="text-xs text-red-700">{result.message}</span>}
    </span>
  );
}
