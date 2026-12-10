import { Suspense } from "react";
import { Download } from "lucide-react";
import { pagePermission } from "@/lib/auth";
import { can } from "@/lib/roles";
import { isEmailConfigured } from "@/lib/email";
import { Card, PageHeader, AdminPagination, fmtDate } from "@/components/admin/parts";
import { NewsletterComposer, SubscriberActions } from "@/components/admin/Newsletter";

export const metadata = { title: "Newsletter" };
const PER = 50;

export default function SubscribersPage({ searchParams }: PageProps<"/admin/subscribers">) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
      {searchParams.then((sp) => <Subscribers page={Math.max(1, Number(sp.page) || 1)} q={typeof sp.q === "string" ? sp.q.slice(0, 80) : ""} />)}
    </Suspense>
  );
}

async function Subscribers({ page, q }: { page: number; q: string }) {
  const { supabase, staff } = await pagePermission("subscribers.view");
  let list = supabase.from("newsletter_subscribers").select("id,email,subscribed_at,is_active,unsubscribed_at", { count: "exact" });
  const term = q.replace(/[%_\\,()"]/g, " ").trim();
  if (term) list = list.ilike("email", `%${term}%`);
  const head = { count: "exact" as const, head: true };
  const canSend = can(staff.role, "newsletter.send");
  const [{ data, count }, active, issues, recent] = await Promise.all([
    list.order("subscribed_at", { ascending: false }).range((page - 1) * PER, page * PER - 1),
    supabase.from("newsletter_subscribers").select("id", head).eq("is_active", true).then((r) => r.count ?? 0),
    supabase.from("newsletter_issues").select("id,subject,recipients,sent,failed,created_at").order("created_at", { ascending: false }).limit(5).then((r) => r.data ?? [], () => []),
    canSend
      ? supabase.from("news").select("id,title").in("status", ["published", "scheduled"]).lte("published_at", new Date().toISOString()).order("published_at", { ascending: false }).limit(30).then((r) => r.data ?? [])
      : Promise.resolve([]),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Newsletter"
        description={`${active.toLocaleString("en-IN")} active subscribers · ${(count ?? 0).toLocaleString("en-IN")} total${term ? " matching" : ""}`}
        actions={<a href="/admin/export/subscribers" className="btn"><Download className="h-4 w-4" /> Export CSV</a>}
      />
      {canSend && (
        <Card title="Send a newsletter">
          {isEmailConfigured() ? (
            <NewsletterComposer articles={recent as { id: number; title: string }[]} active={active} />
          ) : (
            <p className="text-sm text-muted">
              Sending is turned off because no email provider is configured. Add <code>RESEND_API_KEY</code> and <code>NEWSLETTER_FROM</code> (a sender on a domain verified with Resend) to the server environment. See README → Newsletter. Sign-ups keep working meanwhile.
            </p>
          )}
          {issues.length > 0 && (
            <div className="mt-5 border-t border-line pt-4">
              <h3 className="mb-2 text-sm font-bold">Recently sent</h3>
              <ul className="space-y-1 text-sm">
                {issues.map((i) => <li key={i.id}>{fmtDate(i.created_at)} · <strong>{i.subject}</strong> · {i.sent}/{i.recipients} delivered{i.failed ? `, ${i.failed} failed` : ""}</li>)}
              </ul>
            </div>
          )}
        </Card>
      )}
      <form className="flex gap-2" action="/admin/subscribers">
        <input name="q" defaultValue={q} placeholder="Search email…" className="input max-w-sm" aria-label="Search email" />
        <button className="btn">Search</button>
      </form>
      <div className="card overflow-x-auto">
        <table className="table min-w-[640px]">
          <thead><tr><th>Email</th><th>Subscribed</th><th>Status</th><th /></tr></thead>
          <tbody>
            {(data ?? []).length === 0 && <tr><td colSpan={4} className="!py-10 text-center text-muted">No subscribers{term ? " match" : " yet"}.</td></tr>}
            {(data ?? []).map((s) => (
              <tr key={s.id}>
                <td className="font-medium">{s.email}</td>
                <td className="text-xs text-muted">{fmtDate(s.subscribed_at)}</td>
                <td>{s.is_active ? <span className="badge bg-emerald-100 text-emerald-800">Active</span> : <span className="badge bg-slate-100 text-slate-600">Unsubscribed{s.unsubscribed_at ? ` ${fmtDate(s.unsubscribed_at, false)}` : ""}</span>}</td>
                <td className="text-right">{can(staff.role, "users.manage") && <SubscriberActions id={s.id} email={s.email} />}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <AdminPagination page={page} pages={Math.ceil((count ?? 0) / PER)} href={(p) => `/admin/subscribers?page=${p}${q ? `&q=${encodeURIComponent(q)}` : ""}`} />
    </div>
  );
}
