import Image from "next/image";
import Link from "next/link";
import { ExternalLink, LogOut } from "lucide-react";
import { requireStaff, type Staff } from "@/lib/auth";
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
  return <AdminFrame staff={staff} badges={badges}>{children}</AdminFrame>;
}

type FrameStaff = Pick<Staff, "full_name" | "email" | "avatar_url" | "role">;

/** The panel's chrome (sidebar, mobile bars). Presentational, so it can be checked without a session. */
export function AdminFrame({ staff, badges, children }: { staff: FrameStaff; badges: Awaited<ReturnType<typeof counts>>; children: React.ReactNode }) {
  const initials = (staff.full_name || staff.email).slice(0, 1).toUpperCase();
  const avatar = (size: "sm" | "md") => (
    <span className={`grid shrink-0 place-items-center overflow-hidden rounded-full bg-white/15 font-bold text-white ${size === "sm" ? "h-8 w-8 text-xs" : "h-9 w-9 text-sm"}`}>
      {staff.avatar_url ? <Image src={staff.avatar_url} alt="" width={36} height={36} unoptimized={!/supabase\.co/.test(staff.avatar_url)} className="h-full w-full object-cover" /> : initials}
    </span>
  );
  // Who is signed in, plus View site / Log out: in the desktop sidebar and at the foot of the mobile menu.
  const account = (
    <div className="border-t border-white/10 p-4">
      <div className="flex items-center gap-3">
        {avatar("md")}
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold text-white">{staff.full_name || staff.email}</div>
          <div className="text-[11px] text-white/50">{ROLE_LABEL[staff.role]}</div>
        </div>
      </div>
      <div className="mt-3 flex gap-2">
        <Link href="/" target="_blank" className="flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-md bg-white/8 py-1.5 text-xs text-white/80 hover:bg-white/15">
          <ExternalLink className="h-3.5 w-3.5" /> View site
        </Link>
        <form action={logout} className="flex flex-1">
          <button className="flex min-h-9 w-full items-center justify-center gap-1.5 rounded-md bg-white/8 py-1.5 text-xs text-white/80 hover:bg-white/15">
            <LogOut className="h-3.5 w-3.5" /> Log out
          </button>
        </form>
      </div>
    </div>
  );
  return (
    <div className="min-h-screen lg:flex">
      <aside className="sticky top-0 z-40 flex h-14 items-center justify-between gap-2 bg-ink pl-3 pr-1 shadow-sm lg:fixed lg:inset-y-0 lg:h-auto lg:w-64 lg:flex-col lg:items-stretch lg:p-0 lg:shadow-none">
        <Link href="/admin" className="flex min-w-0 items-center gap-2.5 lg:border-b lg:border-white/10 lg:px-5 lg:py-4">
          <Image src="/logo.png" alt="" width={36} height={36} className="h-9 w-9 shrink-0 rounded bg-white object-contain p-0.5" />
          <span className="min-w-0 leading-tight">
            <span className="block truncate text-sm font-bold text-white">Nagarkot Network</span>
            <span className="block text-[11px] text-white/50">Newsroom CMS</span>
          </span>
        </Link>
        <AdminNav perms={permissionsOf(staff.role)} badges={badges} account={account} avatar={avatar("sm")} />
        <div className="hidden lg:block">{account}</div>
      </aside>
      {/* relative + overflow-x-clip: nothing inside (not even absolutely positioned bits) can widen the page,
          which is what made phones zoom the whole panel out */}
      <div className="relative min-w-0 flex-1 overflow-x-clip lg:ml-64">
        <main className="mx-auto max-w-[1400px] px-4 pb-28 pt-5 sm:px-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
