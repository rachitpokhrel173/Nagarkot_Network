"use client";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, AlertTriangle, Loader2, X } from "lucide-react";

type Result = { ok: boolean; message: string } | null | undefined;

/** Inline result message (success / error) that clears itself after a while. */
export function Notice({ result, className = "", sticky = false }: { result: Result; className?: string; sticky?: boolean }) {
  const [shown, setShown] = useState<Result>(result);
  const [prev, setPrev] = useState<Result>(result);
  if (result !== prev) {
    setPrev(result);
    setShown(result);
  }
  useEffect(() => {
    if (!shown?.ok || sticky) return;
    const t = setTimeout(() => setShown(null), 6000);
    return () => clearTimeout(t);
  }, [shown, sticky]);
  if (!shown?.message) return null;
  return (
    <div
      role={shown.ok ? "status" : "alert"}
      className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-sm ${shown.ok ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-red-200 bg-red-50 text-red-800"} ${className}`}
    >
      {shown.ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> : <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />}
      <span className="flex-1">{shown.message}</span>
      <button type="button" onClick={() => setShown(null)} aria-label="Dismiss" className="opacity-60 hover:opacity-100">
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

/** Runs a server action from a button, shows the result, refreshes the page data. */
export function useAction() {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<Result>(null);
  const router = useRouter();
  const run = <R extends { ok: boolean; message: string }>(fn: () => Promise<R>, opts: { refresh?: boolean; onOk?: (r: Extract<R, { ok: true }>) => void } = {}) =>
    start(async () => {
      const r = await fn();
      setResult(r);
      if (r.ok) opts.onOk?.(r as Extract<R, { ok: true }>);
      if (opts.refresh !== false) router.refresh();
    });
  return { pending, result, setResult, run };
}

/** Two-step button for destructive actions: first click asks, second click does it. */
export function ConfirmButton({
  onConfirm,
  children,
  confirmLabel = "Yes, delete",
  question = "Are you sure?",
  className = "btn-danger btn-sm",
  disabled,
}: {
  onConfirm: () => void;
  children: React.ReactNode;
  confirmLabel?: string;
  question?: string;
  className?: string;
  disabled?: boolean;
}) {
  const [asking, setAsking] = useState(false);
  useEffect(() => {
    if (!asking) return;
    const t = setTimeout(() => setAsking(false), 8000);
    return () => clearTimeout(t);
  }, [asking]);
  if (asking) {
    return (
      <span className="inline-flex flex-wrap items-center gap-1.5 rounded-lg bg-red-50 px-2 py-1 text-xs text-red-800">
        <span className="font-semibold">{question}</span>
        <button type="button" className="btn-danger btn-sm !border-red-400" onClick={() => { setAsking(false); onConfirm(); }}>{confirmLabel}</button>
        <button type="button" className="btn btn-sm" onClick={() => setAsking(false)}>Cancel</button>
      </span>
    );
  }
  return (
    <button type="button" className={className} disabled={disabled} onClick={() => setAsking(true)}>
      {children}
    </button>
  );
}

export function Spinner({ className = "h-4 w-4" }: { className?: string }) {
  return <Loader2 className={`animate-spin ${className}`} aria-label="Working…" />;
}

/** Accessible on/off switch */
export function Toggle({ checked, onChange, label, disabled, hint }: { checked: boolean; onChange: (v: boolean) => void; label: React.ReactNode; disabled?: boolean; hint?: string }) {
  return (
    <label className={`flex items-start justify-between gap-3 py-1.5 ${disabled ? "opacity-50" : "cursor-pointer"}`}>
      <span className="text-sm">
        <span className="font-medium">{label}</span>
        {hint && <span className="block text-xs text-muted">{hint}</span>}
      </span>
      <span className="relative mt-0.5 inline-flex shrink-0">
        <input type="checkbox" role="switch" className="peer sr-only" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
        <span className="h-5 w-9 rounded-full bg-slate-300 transition peer-checked:bg-ink peer-focus-visible:ring-2 peer-focus-visible:ring-brand peer-focus-visible:ring-offset-2" />
        <span className="absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-white shadow transition peer-checked:translate-x-4" />
      </span>
    </label>
  );
}
