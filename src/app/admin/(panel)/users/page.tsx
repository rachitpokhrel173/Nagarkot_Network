import { Suspense } from "react";
import { pagePermission } from "@/lib/auth";
import { assignableRoles, ROLE_LABEL, type Role } from "@/lib/roles";
import { adminClient } from "@/lib/supabase/admin";
import { isServiceRoleConfigured } from "@/lib/server-env";
import { PageHeader } from "@/components/admin/parts";
import { UserManager, type StaffRow } from "@/components/admin/UserManager";

export const metadata = { title: "Users & roles" };

export default function UsersPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
      <Users />
    </Suspense>
  );
}

async function Users() {
  const { supabase, staff } = await pagePermission("users.manage");
  const { data: profiles } = await supabase.from("profiles").select("id,full_name,slug,role,designation,is_active,show_on_team,created_at").order("is_active", { ascending: false }).order("full_name");

  // Emails and last sign-in come from Supabase Auth (server only).
  const auth = new Map<string, { email: string; last: string | null }>();
  const orphans: { id: string; email: string }[] = [];
  if (isServiceRoleConfigured()) {
    const { data } = await adminClient().auth.admin.listUsers({ perPage: 1000 });
    const known = new Set((profiles ?? []).map((p) => p.id));
    for (const u of data?.users ?? []) {
      auth.set(u.id, { email: u.email ?? "", last: u.last_sign_in_at ?? null });
      if (!known.has(u.id)) orphans.push({ id: u.id, email: u.email ?? "(no email)" });
    }
  }
  const rows: StaffRow[] = (profiles ?? []).map((p) => ({ ...p, role: p.role as Role, email: auth.get(p.id)?.email ?? null, last_sign_in: auth.get(p.id)?.last ?? null }));

  return (
    <div>
      <PageHeader title="Users & roles" description="People who can sign in to the newsroom. Deactivate someone instead of deleting them, so their articles keep their byline." />
      <UserManager
        rows={rows}
        meId={staff.id}
        assignable={assignableRoles(staff.role)}
        roleLabels={ROLE_LABEL}
        orphans={orphans}
        serviceRole={isServiceRoleConfigured()}
      />
      <details className="card mt-6 p-5 text-sm">
        <summary className="cursor-pointer font-bold">What each role can do</summary>
        <ul className="mt-3 space-y-1.5 text-muted">
          <li><strong className="text-ink">Super admin</strong>: everything, including managing administrators and connecting Facebook.</li>
          <li><strong className="text-ink">Admin</strong>: everything except managing administrators and Facebook connection settings.</li>
          <li><strong className="text-ink">Editor</strong>: edit, approve, publish and schedule any article, homepage placement, Facebook sharing, comments, messages, analytics.</li>
          <li><strong className="text-ink">Journalist / Author</strong>: write their own articles and submit them for review; upload images.</li>
          <li><strong className="text-ink">Social media manager</strong>: view articles, share to Facebook, view analytics.</li>
        </ul>
      </details>
    </div>
  );
}
