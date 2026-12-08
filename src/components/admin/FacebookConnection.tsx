"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { cancelFacebookConnect, disconnectFacebook, selectFacebookPage, testFacebookConnection } from "@/app/admin/_actions/facebook";
import { ConfirmButton, Notice, Spinner, useAction } from "./ui";

export function ConnectionActions({ connected, canConnect }: { connected: boolean; canConnect: boolean }) {
  const { pending, result, run } = useAction();
  return (
    <div className="space-y-3">
      <Notice result={result} sticky={result?.ok === false} />
      <div className="flex flex-wrap gap-2">
        {canConnect ? (
          // Full navigation: the OAuth flow leaves the site.
          <a href="/api/facebook/login" className={connected ? "btn" : "btn-primary"}>{connected ? "Reconnect / change Page" : "Connect Facebook Page"}</a>
        ) : (
          <button type="button" className="btn-primary" disabled title="Finish the server setup first">Connect Facebook Page</button>
        )}
        {connected && (
          <>
            <button type="button" className="btn" disabled={pending} onClick={() => run(() => testFacebookConnection())}>{pending ? <Spinner /> : null} Test connection</button>
            <ConfirmButton question="Disconnect and delete the stored token?" confirmLabel="Disconnect" onConfirm={() => run(() => disconnectFacebook())}>Disconnect</ConfirmButton>
          </>
        )}
      </div>
      {connected && <p className="hint">Testing only reads the Page name; it never posts.</p>}
    </div>
  );
}

export function PagePicker({ pendingId, pages }: { pendingId: string; pages: { id: string; name: string; picture: string | null; tasks: string[]; canPost: boolean }[] }) {
  const [choice, setChoice] = useState(pages.find((p) => p.canPost)?.id ?? "");
  const { pending, result, run } = useAction();
  const router = useRouter();
  return (
    <div className="card border-brand p-5">
      <h2 className="mb-1 font-bold">Choose the Page to connect</h2>
      <p className="mb-4 text-sm text-muted">Facebook returned these Pages. Pick the Nagarkot Network Page.</p>
      <Notice result={result} sticky />
      <ul className="mb-4 space-y-2">
        {pages.map((p) => (
          <li key={p.id}>
            <label className={`flex items-center gap-3 rounded-lg border p-3 ${choice === p.id ? "border-ink" : "border-line"} ${p.canPost ? "cursor-pointer" : "opacity-60"}`}>
              <input type="radio" name="page" disabled={!p.canPost} checked={choice === p.id} onChange={() => setChoice(p.id)} />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {p.picture ? <img src={p.picture} alt="" className="h-10 w-10 rounded-full" /> : <span className="h-10 w-10 rounded-full bg-surface" />}
              <span className="flex-1">
                <span className="block font-semibold">{p.name}</span>
                <span className="text-xs text-muted">{p.canPost ? "You can create posts" : "Your role on this Page can't create posts"}</span>
              </span>
              {choice === p.id && <CheckCircle2 className="h-5 w-5 text-ink" />}
            </label>
          </li>
        ))}
      </ul>
      <div className="flex gap-2">
        <button type="button" className="btn-primary" disabled={!choice || pending} onClick={() => run(() => selectFacebookPage(pendingId, choice), { onOk: () => router.replace("/admin/settings/social-media") })}>
          {pending ? <Spinner /> : null} Connect this Page
        </button>
        <button type="button" className="btn-ghost" onClick={() => run(() => cancelFacebookConnect(), { onOk: () => router.replace("/admin/settings/social-media") })}>Cancel</button>
      </div>
    </div>
  );
}
