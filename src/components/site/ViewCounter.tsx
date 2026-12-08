"use client";
import { useEffect } from "react";
import { browserClient } from "@/lib/supabase/browser";

/** Adds one view per browser session per article */
export function ViewCounter({ id }: { id: number }) {
  useEffect(() => {
    const key = `viewed-${id}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
    browserClient().rpc("increment_views", { news_id: id }).then(() => {}, () => {});
  }, [id]);
  return null;
}
