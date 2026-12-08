import { Suspense } from "react";
import { pagePermission } from "@/lib/auth";
import { can } from "@/lib/roles";
import { PageHeader, FilterTabs, AdminPagination } from "@/components/admin/parts";
import { MessageList, type MessageRow } from "@/components/admin/MessageList";

export const metadata = { title: "Messages" };
const PER = 30;
const TABS = ["new", "read", "archived"] as const;

export default function MessagesPage({ searchParams }: PageProps<"/admin/messages">) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
      {searchParams.then((sp) => {
        const s = typeof sp.status === "string" && (TABS as readonly string[]).includes(sp.status) ? sp.status : "new";
        return <Messages status={s} page={Math.max(1, Number(sp.page) || 1)} />;
      })}
    </Suspense>
  );
}

async function Messages({ status, page }: { status: string; page: number }) {
  const { supabase, staff } = await pagePermission("messages.view");
  const head = { count: "exact" as const, head: true };
  const [list, ...counts] = await Promise.all([
    supabase.from("contact_messages").select("id,name,email,phone,subject,message,status,created_at", { count: "exact" }).eq("status", status).order("created_at", { ascending: false }).range((page - 1) * PER, page * PER - 1),
    ...TABS.map((s) => supabase.from("contact_messages").select("id", head).eq("status", s).then((r) => r.count ?? 0)),
  ]);
  return (
    <div>
      <PageHeader title="Messages" description="Sent through the website's contact form. Reply from your own email." />
      <FilterTabs active={status} tabs={TABS.map((t, i) => ({ key: t, label: t[0].toUpperCase() + t.slice(1), count: counts[i] as number, href: `/admin/messages?status=${t}` }))} />
      <MessageList rows={(list.data ?? []) as MessageRow[]} canDelete={can(staff.role, "settings.manage")} />
      <AdminPagination page={page} pages={Math.ceil((list.count ?? 0) / PER)} href={(p) => `/admin/messages?status=${status}&page=${p}`} />
    </div>
  );
}
