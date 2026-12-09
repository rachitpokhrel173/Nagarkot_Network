"use client";
import { useActionState } from "react";
import { subscribe, type PublicFormState } from "@/app/(site)/actions";
import { useFormToken } from "./useFormToken";

export function NewsletterForm() {
  const [state, action, pending] = useActionState<PublicFormState, FormData>(subscribe, null);
  const token = useFormToken();
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="ft" value={token} />
      <div className="flex gap-2">
        <input
          name="email"
          type="email"
          required
          maxLength={254}
          placeholder="तपाईंको इमेल"
          aria-label="इमेल ठेगाना"
          className="min-w-0 flex-1 rounded-md border border-white/15 bg-white/10 px-3 py-2 text-white placeholder:text-white/40 outline-none focus:border-white/50"
        />
        <button disabled={pending || !token}className="rounded-md bg-brand px-4 py-2 font-semibold text-white hover:bg-brand-dark disabled:opacity-60">
          {pending ? "…" : "सदस्यता"}
        </button>
      </div>
      {/* honeypot: hidden from people, bots fill it */}
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-px w-px opacity-0" />
      <p className="text-xs text-white/60">कुनै पनि बेला सदस्यता हटाउन सकिन्छ। <a href="/privacy-policy" className="underline">गोपनीयता नीति</a></p>
      {state && <p role="status" className={`text-sm ${state.ok ? "text-green-300" : "text-red-300"}`}>{state.message}</p>}
    </form>
  );
}
