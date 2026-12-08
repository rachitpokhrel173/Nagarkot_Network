import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { io } from "next/cache";
import { serverClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import { can, type Permission, type Role } from "@/lib/roles";

export type Staff = {
  id: string;
  email: string;
  full_name: string;
  slug: string | null;
  role: Role;
  avatar_url: string | null;
  /** Set on accounts created with a temporary password: they must choose their own before using the newsroom. */
  mustChangePassword: boolean;
};

/** The logged-in, active staff member, or null. One lookup per request. */
export const currentStaff = cache(async () => {
  await io(); // request-time from here on: the auth client reads the clock (token expiry)
  // Without Supabase settings nobody can be signed in. Callers only touch `supabase` once `staff` is set.
  if (!isSupabaseConfigured) {
    await connection(); // still a per-request check, never prerendered
    return { supabase: null as unknown as Awaited<ReturnType<typeof serverClient>>, staff: null as Staff | null };
  }
  const supabase = await serverClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { supabase, staff: null as Staff | null };
  const { data: p } = await supabase
    .from("profiles")
    .select("full_name, slug, role, avatar_url, is_active")
    .eq("id", data.user.id)
    .maybeSingle();
  const staff: Staff | null =
    p && p.is_active
      ? { id: data.user.id, email: data.user.email ?? "", full_name: p.full_name, slug: p.slug, role: p.role, avatar_url: p.avatar_url, mustChangePassword: data.user.app_metadata?.must_change_password === true }
      : null;
  return { supabase, staff };
});

/** Top of every admin page / action. Redirects to login when not signed in. */
export async function requireStaff(opts: { allowPasswordChange?: boolean } = {}) {
  const { supabase, staff } = await currentStaff();
  if (!staff) redirect("/admin/login");
  // First sign-in with a temporary password: only the profile page (to change it) is open.
  if (staff.mustChangePassword && !opts.allowPasswordChange) redirect("/admin/profile?first=1");
  return { supabase, staff };
}

export class PermissionError extends Error {}

/** For server actions: throws (never silently succeeds) when the role lacks the permission. */
export async function requirePermission(perm: Permission) {
  const ctx = await requireStaff();
  if (!can(ctx.staff.role, perm)) throw new PermissionError("You don't have permission to do this.");
  return ctx;
}

/** For pages: shows the "not allowed" screen instead of throwing. */
export async function pagePermission(perm: Permission) {
  const ctx = await requireStaff();
  if (!can(ctx.staff.role, perm)) redirect("/admin?denied=1");
  return ctx;
}
