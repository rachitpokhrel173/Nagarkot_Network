"use client";
import { useActionState } from "react";
import { sendContact, type PublicFormState } from "@/app/(site)/actions";
import { useFormToken } from "./useFormToken";

export function ContactForm() {
  const [state, action, pending] = useActionState<PublicFormState, FormData>(sendContact, null);
  const token = useFormToken();
  if (state?.ok) {
    return <p role="status" className="rounded-md border border-green-200 bg-green-50 p-5 text-green-800">{state.message}</p>;
  }
  const field = "w-full rounded-md border border-line px-3 py-2.5 outline-none focus:border-ink";
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      <label className="block">
        <span className="mb-1 block text-sm font-semibold">नाम *</span>
        <input name="name" required minLength={2} maxLength={100} autoComplete="name" className={field} />
      </label>
      <label className="block">
        <span className="mb-1 block text-sm font-semibold">इमेल *</span>
        <input name="email" type="email" required maxLength={254} autoComplete="email" className={field} />
      </label>
      <label className="block">
        <span className="mb-1 block text-sm font-semibold">फोन</span>
        <input name="phone" type="tel" maxLength={30} autoComplete="tel" className={field} />
      </label>
      <label className="block">
        <span className="mb-1 block text-sm font-semibold">विषय *</span>
        <input name="subject" required minLength={2} maxLength={200} className={field} />
      </label>
      <label className="block sm:col-span-2">
        <span className="mb-1 block text-sm font-semibold">सन्देश *</span>
        <textarea name="message" required minLength={5} maxLength={5000} rows={6} className={field} />
      </label>
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-px w-px opacity-0" />
      <input type="hidden" name="ft" value={token} />
      <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
        <button disabled={pending || !token} className="rounded-md bg-brand px-6 py-2.5 font-semibold text-white hover:bg-brand-dark disabled:opacity-60">
          {pending ? "पठाउँदै…" : "सन्देश पठाउनुहोस्"}
        </button>
        {state && !state.ok && <p role="alert" className="text-sm text-red-700">{state.message}</p>}
      </div>
      <p className="text-xs text-muted sm:col-span-2">तपाईंले पठाएको विवरण जवाफ दिनका लागि मात्र प्रयोग गरिन्छ। <a href="/privacy-policy" className="underline">गोपनीयता नीति</a></p>
    </form>
  );
}
