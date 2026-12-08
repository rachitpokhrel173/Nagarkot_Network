import "server-only";
import { requireStaff } from "@/lib/auth";
import { can } from "@/lib/roles";
import { getFacebookSettings } from "@/lib/facebook/publish";
import { getConnectionInfo } from "@/lib/facebook/connection";
import { isServiceRoleConfigured } from "@/lib/server-env";
import type { EditorPerms } from "@/components/admin/NewsEditor";

/** Everything the editor needs besides the article itself. */
export async function editorContext() {
  const { supabase, staff } = await requireStaff();
  const perms: EditorPerms = {
    publish: can(staff.role, "news.publish"),
    approve: can(staff.role, "news.approve"),
    flags: can(staff.role, "news.flags"),
    editAny: can(staff.role, "news.edit_any"),
    facebook: can(staff.role, "facebook.publish"),
  };
  const [{ data: categories }, { data: authors }, fbSettings, conn] = await Promise.all([
    supabase.from("categories").select("id,name").order("display_order"),
    perms.editAny ? supabase.from("profiles").select("id,full_name").eq("is_active", true).order("full_name") : Promise.resolve({ data: [] }),
    getFacebookSettings(),
    perms.facebook && isServiceRoleConfigured() ? getConnectionInfo().catch(() => null) : Promise.resolve(null),
  ]);
  return {
    supabase,
    staff,
    perms,
    categories: (categories ?? []) as { id: number; name: string }[],
    authors: (authors ?? []) as { id: string; full_name: string }[],
    fbSettings,
    fbConnected: conn?.status === "connected",
    me: { id: staff.id, name: staff.full_name },
  };
}
