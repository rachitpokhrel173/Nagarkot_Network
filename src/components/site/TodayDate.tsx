"use client";
import { useSyncExternalStore } from "react";
import { adDate, bsDate } from "@/lib/format";

/** Today's date in Nepal: Bikram Sambat (with weekday) and the English date. Rendered in the browser
 *  so the cached page shell never shows a stale day. */
function today() {
  const now = new Date();
  return `${bsDate(now, { weekday: true })}|${adDate(now)}`;
}
const subscribe = (cb: () => void) => {
  const t = setInterval(cb, 60_000);
  return () => clearInterval(t);
};

export function TodayDate() {
  const text = useSyncExternalStore(subscribe, today, () => "|");
  const [bs, ad] = text.split("|");
  return (
    <span className="flex items-center gap-2 min-h-4" suppressHydrationWarning>
      <span className="font-semibold text-white/90">{bs}</span>
      {ad && <span className="hidden sm:inline text-white/55">{ad}</span>}
    </span>
  );
}
