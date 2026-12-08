"use client";
import { useActionState } from "react";
import { postComment, type PublicFormState } from "@/app/(site)/actions";
import { useFormToken } from "./useFormToken";

export function CommentForm({ newsId }: { newsId: number }) {
  const [state, action, pending] = useActionState<PublicFormState, FormData>(postComment, null);
  const token = useFormToken();
  if (state?.ok) return <p role="status" className="rounded-md border border-green-200 bg-green-50 p-4 text-green-800">{state.message}</p>;
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="news_id" value={newsId} />
      <input type="hidden" name="ft" value={token} />
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-px w-px opacity-0" />
      <label className="block">
        <span className="mb-1 block text-sm font-semibold">तपाईंको नाम</span>
        <input name="name" required minLength={2} maxLength={80} autoComplete="name" className="w-full rounded-md border border-line px-3 py-2 outline-none focus:border-ink sm:max-w-sm" />
      </label>
      <label className="block">
        <span className="mb-1 block text-sm font-semibold">प्रतिक्रिया</span>
        <textarea name="body" required minLength={2} maxLength={2000} rows={4} className="w-full rounded-md border border-line px-3 py-2 outline-none focus:border-ink" />
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button disabled={pending || !token} className="rounded-md bg-ink px-5 py-2 font-semibold text-white hover:bg-ink-2 disabled:opacity-60">
          {pending ? "पठाउँदै…" : "प्रतिक्रिया पठाउनुहोस्"}
        </button>
        <span className="text-xs text-muted">सबै प्रतिक्रिया प्रकाशनअघि सम्पादकले हेर्छन्।</span>
      </div>
      {state && !state.ok && <p role="alert" className="text-sm text-red-700">{state.message}</p>}
    </form>
  );
}
