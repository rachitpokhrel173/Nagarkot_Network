"use client";
import { useState } from "react";
import { deleteTag, mergeTags, renameTag } from "@/app/admin/_actions/content";
import { tagPath } from "@/lib/format";
import { ConfirmButton, Notice, useAction } from "./ui";

type Tag = { id: number; name: string; slug: string; count: number };

export function TagManager({ rows }: { rows: Tag[] }) {
  const { pending, result, run } = useAction();
  const [editing, setEditing] = useState<number | null>(null);
  const [name, setName] = useState("");
  const [mergeFrom, setMergeFrom] = useState<number | "">("");
  const [mergeInto, setMergeInto] = useState<number | "">("");

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="space-y-3">
        <Notice result={result} />
        <div className="card overflow-x-auto">
          <table className="table">
            <thead><tr><th>Tag</th><th className="text-right">Articles</th><th /></tr></thead>
            <tbody>
              {rows.length === 0 && <tr><td colSpan={3} className="!py-10 text-center text-muted">No tags found.</td></tr>}
              {rows.map((t) => (
                <tr key={t.id}>
                  <td>
                    {editing === t.id ? (
                      <form
                        className="flex gap-2"
                        onSubmit={(e) => {
                          e.preventDefault();
                          run(() => renameTag(t.id, name), { onOk: () => setEditing(null) });
                        }}
                      >
                        <input autoFocus value={name} onChange={(e) => setName(e.target.value)} className="input h-9 py-1" aria-label="Tag name" maxLength={60} />
                        <button className="btn-primary btn-sm" disabled={pending}>Save</button>
                        <button type="button" className="btn-ghost btn-sm" onClick={() => setEditing(null)}>Cancel</button>
                      </form>
                    ) : (
                      <a href={tagPath(t.slug)} target="_blank" className="font-semibold hover:underline">{t.name}</a>
                    )}
                  </td>
                  <td className="text-right tabular-nums">{t.count}</td>
                  <td className="whitespace-nowrap text-right">
                    <button type="button" className="btn-ghost btn-sm" onClick={() => { setEditing(t.id); setName(t.name); }}>Rename</button>
                    <ConfirmButton className="btn-ghost btn-sm text-red-700" question={t.count ? `Remove from ${t.count} articles?` : "Delete?"} onConfirm={() => run(() => deleteTag(t.id))}>Delete</ConfirmButton>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <div className="card h-fit space-y-3 p-5">
        <h2 className="font-bold">Merge tags</h2>
        <p className="text-sm text-muted">All articles of the first tag get the second tag; the first tag is then deleted.</p>
        <label className="block"><span className="label">Merge this tag…</span>
          <select className="input" value={mergeFrom} onChange={(e) => setMergeFrom(e.target.value ? Number(e.target.value) : "")}>
            <option value="">Choose…</option>
            {rows.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.count})</option>)}
          </select>
        </label>
        <label className="block"><span className="label">…into this tag</span>
          <select className="input" value={mergeInto} onChange={(e) => setMergeInto(e.target.value ? Number(e.target.value) : "")}>
            <option value="">Choose…</option>
            {rows.filter((t) => t.id !== mergeFrom).map((t) => <option key={t.id} value={t.id}>{t.name} ({t.count})</option>)}
          </select>
        </label>
        <ConfirmButton
          className="btn-primary w-full"
          disabled={!mergeFrom || !mergeInto || pending}
          question="Merge now?"
          confirmLabel="Merge"
          onConfirm={() => mergeFrom && mergeInto && run(() => mergeTags(mergeFrom, mergeInto), { onOk: () => { setMergeFrom(""); setMergeInto(""); } })}
        >
          Merge tags
        </ConfirmButton>
      </div>
    </div>
  );
}
