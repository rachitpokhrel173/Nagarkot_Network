import Image from "next/image";
import Link from "next/link";
import { ExternalLink, LogOut } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { can, permissionsOf, ROLE_LABEL } from "@/lib/roles";
import { logout } from "@/app/admin/_actions/users";
import { AdminNav } from "./AdminNav";

async function counts(supabase: Awaited<ReturnType<typeof requireStaff>>["supabase"], role: Parameters<typeof can>[0]) {
  const head = { count: "exact" as const, head: true };
  const n = (q: PromiseLike<{ count: number | null }>) => Promise.resolve(q).then((r) => r.count ?? 0, () => 0);
  const [review, comments, messages, fbFailed] = await Promise.all([
    can(role, "news.approve") ? n(supabase.from("news").select("id", head).eq("status", "pending_review")) : 0,
    can(role, "comments.moderate") ? n(supabase.from("comments").select("id", head).eq("status", "pending")) : 0,
    can(role, "messages.view") ? n(supabase.from("contact_messages").select("id", head).eq("status", "new")) : 0,
    can(role, "facebook.publish") ? n(supabase.from("facebook_publications").select("id", head).eq("status", "failed")) : 0,
  ]);
  return { review, comments, messages, fbFailed };
}

export async function AdminShell({ children }: { children: React.ReactNode }) {
  // The frame only needs a signed-in person; each page enforces the temporary-password lock itself
  // (enforcing it here too would redirect /admin/profile to itself forever).
  const { supabase, staff } = await requireStaff({ allowPasswordChange: true });
  const badges = await counts(supabase, staff.role);
  const initials = (staff.full_name || staff.email).slice(0, 1).toUpperCase();
  return (
    <div className="min-h-screen lg:flex">
      <aside className="sticky top-0 z-40 flex items-center justify-between bg-ink px-3 py-2 lg:fixed lg:inset-y-0 lg:w-64 lg:flex-col lg:items-stretch lg:p-0">
        <Link href="/admin" className="flex items-center gap-2.5 lg:border-b lg:border-white/10 lg:px-5 lg:py-4">
          <Image src="/logo.png" alt="" width={36} height={36} className="h-9 w-9 rounded bg-white object-contain p-0.5" />
          <span className="leading-tight">
            <span className="block text-sm font-bold text-white">Nagarkot Network</span>
            <span className="block text-[11px] text-white/50">Newsroom CMS</span>
          </span>
        </Link>
        <AdminNav perms={permissionsOf(staff.role)} badges={badges} />
        <div className="hidden border-t border-white/10 p-4 lg:block">
          <div className="flex items-center gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-full bg-white/15 text-sm font-bold text-white">
              {staff.avatar_url ? <Image src={staff.avatar_url} alt="" width={36} height={36} unoptimized={!/supabase\.co/.test(staff.avatar_url)} className="h-9 w-9 object-cover" /> : initials}
            </span>
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-white">{staff.full_name || staff.email}</div>
              <div className="text-[11px] text-white/50">{ROLE_LABEL[staff.role]}</div>
            </div>
          </div>
          <div className="mt-3 flex gap-2">
            <Link href="/" target="_blank" className="flex flex-1 items-center justify-center gap-1.5 rounded-md bg-white/8 py-1.5 text-xs text-white/80 hover:bg-white/15">
              <ExternalLink className="h-3.5 w-3.5" /> View site
            </Link>
            <form action={logout} className="flex-1">
              <button className="flex w-full items-center justify-center gap-1.5 rounded-md bg-white/8 py-1.5 text-xs text-white/80 hover:bg-white/15">
                <LogOut className="h-3.5 w-3.5" /> Log out
              </button>
            </form>
          </div>
        </div>
      </aside>
      {/* overflow-x-clip: one over-wide element must never make phones zoom the whole panel out */}
      <div className="min-w-0 flex-1 overflow-x-clip lg:ml-64">
        <div className="flex items-center justify-end gap-3 border-b border-line bg-white px-4 py-2 text-sm lg:hidden">
          <span className="mr-auto truncate text-muted">{staff.full_name} · {ROLE_LABEL[staff.role]}</span>
          <Link href="/" target="_blank" className="text-muted hover:text-ink">View site</Link>
          <form action={logout}><button className="text-muted hover:text-ink">Log out</button></form>
        </div>
        <main className="mx-auto max-w-[1400px] p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
