"use client";
import { useSyncExternalStore } from "react";
import { bsDate, relativeNe } from "@/lib/format";

const subscribe = (cb: () => void) => {
  const t = setInterval(cb, 60_000);
  return () => clearInterval(t);
};

/** "५ मिनेट अगाडि" in the browser; the absolute BS date in the cached server HTML (and for old items). */
export function TimeAgo({ iso, withTime = false }: { iso: string | null | undefined; withTime?: boolean }) {
  const text = useSyncExternalStore(
    subscribe,
    () => relativeNe(iso),
    () => bsDate(iso, { time: withTime }),
  );
  if (!iso) return null;
  return <time dateTime={iso}>{text}</time>;
}
