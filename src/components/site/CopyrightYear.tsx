"use client";
import { useSyncExternalStore } from "react";
import { toNepaliDigits } from "@/lib/format";

const noop = () => () => {};
/** Current year, read in the browser so the cached footer never goes stale. */
export function CopyrightYear() {
  const y = useSyncExternalStore(noop, () => new Date().getFullYear(), () => 0);
  return <span suppressHydrationWarning>{y ? toNepaliDigits(y) : ""}</span>;
}
