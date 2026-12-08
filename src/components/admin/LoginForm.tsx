"use client";
import { useActionState, useState } from "react";
import { login, requestPasswordReset, type FormState } from "@/app/admin/_actions/users";

export function LoginForm({ next, linkError }: { next?: string; linkError?: boolean }) {
  const [mode, setMode] = useState<"login" | "reset">("login");
  const [state, action, pending] = useActionState<FormState, FormData>(login, null);
  const [rState, rAction, rPending] = useActionState<FormState, FormData>(requestPasswordReset, null);

  if (mode === "reset") {
    return (
      <form action={rAction} className="space-y-4">
        <p className="text-sm text-muted">Enter your account email. If it exists, Supabase sends a link to set a new password.</p>
        <label className="block">
          <span className="label">Email</span>
          <input name="email" type="email" required autoComplete="email" className="input mt-1" />
        </label>
        {rState && <p className={`text-sm ${rState.ok ? "text-emerald-700" : "text-red-600"}`} role="status">{rState.message}</p>}
        <button disabled={rPending} className="btn-primary w-full">{rPending ? "Sending…" : "Send reset link"}</button>
        <button type="button" className="btn-ghost w-full" onClick={() => setMode("login")}>← Back to login</button>
      </form>
    );
  }
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={next ?? ""} />
      {linkError && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">That email link is invalid or expired. Request a new one.</p>}
      <label className="block">
        <span className="label">Email</span>
        <input name="email" type="email" required autoComplete="email" className="input mt-1" />
      </label>
      <label className="block">
        <span className="label">Password</span>
        <input name="password" type="password" required autoComplete="current-password" className="input mt-1" />
      </label>
      {state && !state.ok && <p className="text-sm text-red-600" role="alert">{state.message}</p>}
      <button disabled={pending} className="btn-primary w-full">{pending ? "Signing in…" : "Sign in"}</button>
      <button type="button" className="w-full text-center text-sm text-muted hover:text-ink" onClick={() => setMode("reset")}>Forgot password?</button>
    </form>
  );
}
