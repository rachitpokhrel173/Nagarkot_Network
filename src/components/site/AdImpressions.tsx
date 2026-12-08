"use client";
import { useEffect } from "react";
import { browserClient } from "@/lib/supabase/browser";

/** Counts one impression per ad per browser session (aggregate counter only, nothing about the visitor). */
export function AdImpressions({ ids }: { ids: number[] }) {
  const key = ids.join(",");
  useEffect(() => {
    const db = browserClient();
    for (const id of key.split(",").map(Number)) {
      const k = `ad-seen-${id}`;
      if (sessionStorage.getItem(k)) continue;
      sessionStorage.setItem(k, "1");
      db.rpc("ad_event", { p_id: id, p_kind: "view" }).then(() => {}, () => {});
    }
  }, [key]);
  return null;
}
