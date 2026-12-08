import { currentStaff } from "@/lib/auth";
import { can } from "@/lib/roles";

/** CSV of newsletter subscribers (staff with subscriber access only). */
export async function GET() {
  const { supabase, staff } = await currentStaff();
  if (!staff || staff.mustChangePassword || !can(staff.role, "subscribers.view")) return new Response("Forbidden", { status: 403 });
  const rows: { email: string; subscribed_at: string; is_active: boolean; unsubscribed_at: string | null }[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from("newsletter_subscribers").select("email,subscribed_at,is_active,unsubscribed_at").order("subscribed_at").range(from, from + 999);
    if (error) return new Response("Could not export.", { status: 500 });
    rows.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  const esc = (s: string) => {
    const v = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
    return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
  };
  const csv = ["email,subscribed_at,status,unsubscribed_at", ...rows.map((r) => [esc(r.email), r.subscribed_at, r.is_active ? "active" : "unsubscribed", r.unsubscribed_at ?? ""].join(","))].join("\r\n");
  const day = new Date().toISOString().slice(0, 10);
  return new Response("﻿" + csv, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="nagarkot-subscribers-${day}.csv"`, "Cache-Control": "no-store" },
  });
}
