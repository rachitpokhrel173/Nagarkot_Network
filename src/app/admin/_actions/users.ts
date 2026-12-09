"use server";
import { createHash } from "node:crypto";
import { redirect } from "next/navigation";
import { visitorHash } from "@/lib/request";
import { updateTag } from "next/cache";
import { z } from "zod";
import { requirePermission, requireStaff } from "@/lib/auth";
import { serverClient } from "@/lib/supabase/server";
import { adminClient } from "@/lib/supabase/admin";
import { assignableRoles, ROLES, type Role } from "@/lib/roles";
import { firstError, newUserSchema, profileSchema } from "@/lib/validation";
import { isServiceRoleConfigured } from "@/lib/server-env";
import { SITE_URL, isSupabaseConfigured } from "@/lib/env";
import { slugify } from "@/lib/format";
import { act, dbMessage, logActivity, type ActionResult } from "./util";

// ───────────── Sign-in ─────────────

export type FormState = { ok: boolean; message: string } | null;

/**
 * Brute-force protection for sign-in and password-reset requests. Sign-in runs on this server, so Supabase
 * sees the host's address rather than the visitor's, and its own per-IP limits cannot tell attackers
 * apart. This counts attempts per visitor (salted daily IP hash) and per account (hashed email) in the
 * existing rate_limits table. If the limiter itself is unavailable, sign-in still works (fail open).
 */
async function tooManyAttempts(kind: "login" | "reset", email: string): Promise<boolean> {
  if (!isServiceRoleConfigured()) return false;
  try {
    const db = adminClient();
    const who = await visitorHash();
    const acct = createHash("sha256").update(email).digest("base64url").slice(0, 32);
    const [ip, account] = await Promise.all([
      db.rpc("rate_limit_hit", { p_key: `${kind}:ip:${who}`, p_max: kind === "login" ? 10 : 5, p_window: "15 minutes" }),
      db.rpc("rate_limit_hit", { p_key: `${kind}:acct:${acct}`, p_max: kind === "login" ? 8 : 3, p_window: "15 minutes" }),
    ]);
    if (ip.error || account.error) {
      console.error(`[${kind}] rate limiter unavailable:`, ip.error?.code ?? account.error?.code);
      return false;
    }
    return ip.data === false || account.data === false;
  } catch {
    return false;
  }
}

export async function login(_prev: FormState, form: FormData): Promise<FormState> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  if (!email || !password) return { ok: false, message: "Enter your email and password." };
  if (email.length > 254 || password.length > 200) return { ok: false, message: "Email or password is incorrect." };
  if (!isSupabaseConfigured) return { ok: false, message: "Sign-in is not set up yet (Supabase environment variables are missing)." };
  if (await tooManyAttempts("login", email)) return { ok: false, message: "Too many sign-in attempts. Wait 15 minutes and try again." };
  const supabase = await serverClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    if (error.status === undefined || error.status === 0 || /fetch|network|timeout|abort/i.test(error.name + error.message)) {
      console.error("[login] cannot reach Supabase Auth:", error.name, error.message);
      return { ok: false, message: "The server could not reach the sign-in service. Please try again in a minute; if it keeps happening, the hosting's network connection needs checking." };
    }
    return { ok: false, message: /rate|too many/i.test(error.message) ? "Too many attempts. Wait a few minutes and try again." : "Email or password is incorrect." };
  }
  const { data: profile } = await supabase.from("profiles").select("is_active").eq("id", data.user.id).maybeSingle();
  if (!profile?.is_active) {
    await supabase.auth.signOut();
    return { ok: false, message: profile ? "This account has been deactivated. Contact an administrator." : "This account has no newsroom access. Ask an administrator to add you." };
  }
  const next = String(form.get("next") ?? "");
  redirect(next.startsWith("/admin") && !next.startsWith("//") ? next : "/admin");
}

export async function logout() {
  const supabase = await serverClient();
  await supabase.auth.signOut();
  redirect("/admin/login");
}

/** Sends a password-reset email (Supabase Auth). Always answers the same way, so it can't be used to find accounts. */
export async function requestPasswordReset(_prev: FormState, form: FormData): Promise<FormState> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, message: "Enter a valid email." };
  if (!isSupabaseConfigured) return { ok: false, message: "Password reset is not set up yet (Supabase environment variables are missing)." };
  // Same answer when limited, so the form still can't be used to find accounts.
  if (await tooManyAttempts("reset", email)) return { ok: true, message: "If this email has an account, a reset link has been sent." };
  const supabase = await serverClient();
  await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${SITE_URL}/api/auth/callback?next=/admin/profile%23password` });
  return { ok: true, message: "If this email has an account, a reset link has been sent." };
}

export async function changePassword(_prev: FormState, form: FormData): Promise<FormState> {
  const { supabase, staff } = await requireStaff({ allowPasswordChange: true });
  const pw = String(form.get("password") ?? "");
  if (pw.length < 10) return { ok: false, message: "Use at least 10 characters." };
  if (pw.length > 72) return { ok: false, message: "Use at most 72 characters." };
  if (pw !== String(form.get("confirm") ?? "")) return { ok: false, message: "The two passwords don't match." };
  const { error } = await supabase.auth.updateUser({ password: pw });
  if (error) return { ok: false, message: /different/i.test(error.message) ? "Choose a password different from the current one." : error.message };
  if (staff.mustChangePassword) {
    // Clear the "temporary password" flag (only the service role can write app_metadata).
    const { error: flagError } = await adminClient().auth.admin.updateUserById(staff.id, { app_metadata: { must_change_password: false } });
    if (flagError) return { ok: false, message: "Password changed, but the account could not be unlocked. Ask an administrator." };
    redirect("/admin?welcome=1");
  }
  return { ok: true, message: "Password changed." };
}

// ───────────── Own profile ─────────────

export async function updateOwnProfile(input: z.input<typeof profileSchema>): Promise<ActionResult> {
  return act(async () => {
    const { supabase, staff } = await requireStaff();
    const p = profileSchema.safeParse(input);
    if (!p.success) return { ok: false, message: firstError(p.error) };
    const { error } = await supabase.from("profiles").update(p.data).eq("id", staff.id);
    if (error) return { ok: false, message: error.code === "23505" ? "That profile URL is taken. Choose another." : dbMessage(error) };
    updateTag("team");
    updateTag("news");
    return { ok: true, message: "Profile saved." };
  });
}

// ───────────── Team management ─────────────

/** Creates a login + profile. Admins can't create admins; only a super admin can. */
export async function createStaffUser(input: z.input<typeof newUserSchema>): Promise<ActionResult> {
  return act(async () => {
    const { supabase, staff } = await requirePermission("users.manage");
    if (!isServiceRoleConfigured()) return { ok: false, message: "Creating logins needs SUPABASE_SERVICE_ROLE_KEY on the server. Alternatively add the user in Supabase → Authentication." };
    const p = newUserSchema.safeParse(input);
    if (!p.success) return { ok: false, message: firstError(p.error) };
    if (!assignableRoles(staff.role).includes(p.data.role)) return { ok: false, message: "You can't assign that role." };

    const admin = adminClient();
    const { data, error } = await admin.auth.admin.createUser({ email: p.data.email, password: p.data.password, email_confirm: true, user_metadata: { full_name: p.data.full_name } });
    if (error || !data.user) {
      return { ok: false, message: /already|registered|exists/i.test(error?.message ?? "") ? "A login with this email already exists. Set their role from the list instead." : "Could not create the login." };
    }
    let slug = slugify(p.data.full_name).replace(/[^a-z0-9-]/g, "") || `staff-${data.user.id.slice(0, 6)}`;
    const { data: clash } = await admin.from("profiles").select("id").eq("slug", slug).maybeSingle();
    if (clash) slug = `${slug}-${data.user.id.slice(0, 4)}`;
    const { error: pErr } = await admin.from("profiles").insert({ id: data.user.id, full_name: p.data.full_name, role: p.data.role, slug, show_on_team: false });
    if (pErr) return { ok: false, message: "Login created but the profile could not be saved. Set it up from the list." };
    await logActivity(supabase, "created", "user", data.user.id, `${p.data.full_name} (${p.data.role})`);
    return { ok: true, message: `Account created. Give ${p.data.full_name} their temporary password privately and ask them to change it.` };
  });
}

/** Gives an existing Supabase login (no profile yet) newsroom access. */
export async function grantAccess(userId: string, role: Role, fullName: string): Promise<ActionResult> {
  return act(async () => {
    const { supabase, staff } = await requirePermission("users.manage");
    if (!assignableRoles(staff.role).includes(role)) return { ok: false, message: "You can't assign that role." };
    if (!isServiceRoleConfigured()) return { ok: false, message: "Needs SUPABASE_SERVICE_ROLE_KEY." };
    const name = fullName.trim().slice(0, 100) || "Staff";
    const slug = (slugify(name).replace(/[^a-z0-9-]/g, "") || "staff") + "-" + userId.slice(0, 4);
    const { error } = await adminClient().from("profiles").insert({ id: userId, full_name: name, role, slug, show_on_team: false });
    if (error) return { ok: false, message: dbMessage(error) };
    await logActivity(supabase, "granted", "user", userId, `${name} (${role})`);
    return { ok: true, message: "Access granted." };
  });
}

/** Role / active status / public profile changes by an admin. The database guard enforces the same rules. */
export async function updateStaff(userId: string, patch: { role?: Role; is_active?: boolean; show_on_team?: boolean; designation?: string; full_name?: string }): Promise<ActionResult> {
  return act(async () => {
    const { supabase, staff } = await requirePermission("users.manage");
    if (userId === staff.id && (patch.role !== undefined || patch.is_active === false)) return { ok: false, message: "You can't change your own role or deactivate yourself." };
    const { data: target } = await supabase.from("profiles").select("role,full_name").eq("id", userId).maybeSingle();
    if (!target) return { ok: false, message: "User not found." };
    const manageable = assignableRoles(staff.role);
    if (!manageable.includes(target.role)) return { ok: false, message: "Only a super admin can change administrators." };
    if (patch.role && (!ROLES.includes(patch.role) || !manageable.includes(patch.role))) return { ok: false, message: "You can't assign that role." };
    const row = {
      ...(patch.role && { role: patch.role }),
      ...(patch.is_active !== undefined && { is_active: patch.is_active }),
      ...(patch.show_on_team !== undefined && { show_on_team: patch.show_on_team }),
      ...(patch.designation !== undefined && { designation: patch.designation.trim().slice(0, 100) || null }),
      ...(patch.full_name !== undefined && patch.full_name.trim() && { full_name: patch.full_name.trim().slice(0, 100) }),
    };
    const { error } = await supabase.from("profiles").update(row).eq("id", userId);
    if (error) return { ok: false, message: dbMessage(error) };
    // A deactivated person is signed out everywhere (their sessions are revoked).
    if (patch.is_active === false && isServiceRoleConfigured()) await adminClient().auth.admin.signOut(userId).catch(() => {});
    await logActivity(supabase, "updated", "user", userId, `${target.full_name}: ${JSON.stringify(row)}`);
    updateTag("team");
    return { ok: true, message: "Saved." };
  });
}

export async function sendResetLinkTo(userId: string): Promise<ActionResult> {
  return act(async () => {
    const { staff } = await requirePermission("users.manage");
    if (!isServiceRoleConfigured()) return { ok: false, message: "Needs SUPABASE_SERVICE_ROLE_KEY." };
    const admin = adminClient();
    const { data: target } = await admin.from("profiles").select("role").eq("id", userId).maybeSingle();
    if (!target || (!assignableRoles(staff.role).includes(target.role) && userId !== staff.id)) return { ok: false, message: "Not allowed." };
    const { data: u } = await admin.auth.admin.getUserById(userId);
    if (!u.user?.email) return { ok: false, message: "User has no email." };
    const { error } = await (await serverClient()).auth.resetPasswordForEmail(u.user.email, { redirectTo: `${SITE_URL}/api/auth/callback?next=/admin/profile%23password` });
    return error ? { ok: false, message: "Could not send the email (check Supabase email settings)." } : { ok: true, message: `Password reset email sent to ${u.user.email}.` };
  });
}

