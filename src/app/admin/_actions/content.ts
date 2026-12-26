"use server";
import { updateTag } from "next/cache";
import { z } from "zod";
import { requirePermission } from "@/lib/auth";
import { adSchema, categorySchema, firstError } from "@/lib/validation";
import { slugify } from "@/lib/format";
import { MEDIA_BUCKET } from "@/lib/env";
import { allCopyPaths } from "@/lib/photo-copies";
import { adminClient } from "@/lib/supabase/admin";
import { isServiceRoleConfigured } from "@/lib/server-env";
import { act, dbMessage, logActivity, type ActionResult } from "./util";

// ───────────── Categories ─────────────

export async function saveCategory(input: z.input<typeof categorySchema>): Promise<ActionResult<{ id: number }>> {
  return act(async () => {
    const { supabase } = await requirePermission("categories.manage");
    const p = categorySchema.safeParse(input);
    if (!p.success) return { ok: false, message: firstError(p.error) };
    const { id, ...row } = p.data;
    const r = id
      ? await supabase.from("categories").update(row).eq("id", id).select("id").single()
      : await supabase.from("categories").insert(row).select("id").single();
    if (r.error || !r.data) return { ok: false, message: r.error?.code === "23505" ? "A category with this slug or name already exists." : dbMessage(r.error) };
    await logActivity(supabase, id ? "updated" : "created", "category", r.data.id, row.name);
    updateTag("categories");
    updateTag("news");
    return { ok: true, message: "Category saved.", id: r.data.id };
  });
}

/** Saves a new display order (ids in order). */
export async function reorderCategories(ids: number[]): Promise<ActionResult> {
  return act(async () => {
    const { supabase } = await requirePermission("categories.manage");
    for (const [i, id] of ids.entries()) {
      const { error } = await supabase.from("categories").update({ display_order: (i + 1) * 10 }).eq("id", id);
      if (error) return { ok: false, message: dbMessage(error) };
    }
    updateTag("categories");
    return { ok: true, message: "Order saved." };
  });
}

/**
 * Deletes a category. If articles use it, they must be moved to another category first (`moveTo`),
 * so no published article is left without a valid category.
 */
export async function deleteCategory(id: number, moveTo: number | null): Promise<ActionResult> {
  return act(async () => {
    const { supabase } = await requirePermission("categories.manage");
    const { count } = await supabase.from("news").select("id", { count: "exact", head: true }).eq("category_id", id);
    if ((count ?? 0) > 0) {
      if (!moveTo || moveTo === id) return { ok: false, message: `${count} articles use this category. Choose a category to move them to.` };
      const { error: moveErr } = await supabase.from("news").update({ category_id: moveTo }).eq("category_id", id);
      if (moveErr) return { ok: false, message: dbMessage(moveErr) };
    }
    const { data: cat } = await supabase.from("categories").select("name").eq("id", id).maybeSingle();
    const { error } = await supabase.from("categories").delete().eq("id", id);
    if (error) return { ok: false, message: dbMessage(error) };
    await logActivity(supabase, "deleted", "category", id, `${cat?.name ?? ""}${count ? ` (${count} articles moved)` : ""}`);
    updateTag("categories");
    updateTag("news");
    return { ok: true, message: count ? `Deleted. ${count} articles were moved.` : "Category deleted." };
  });
}

// ───────────── Tags ─────────────

export async function renameTag(id: number, name: string): Promise<ActionResult> {
  return act(async () => {
    const { supabase } = await requirePermission("tags.manage");
    const n = name.trim().slice(0, 60);
    if (!n) return { ok: false, message: "Name is required." };
    const { error } = await supabase.from("tags").update({ name: n, slug: slugify(n) || `tag-${id}` }).eq("id", id);
    if (error) return { ok: false, message: error.code === "23505" ? "A tag with this name exists — merge them instead." : dbMessage(error) };
    updateTag("tags");
    updateTag("news");
    return { ok: true, message: "Tag renamed." };
  });
}

export async function mergeTags(fromId: number, intoId: number): Promise<ActionResult> {
  return act(async () => {
    const { supabase } = await requirePermission("tags.manage");
    if (fromId === intoId) return { ok: false, message: "Choose two different tags." };
    const { error } = await supabase.rpc("merge_tags", { from_id: fromId, into_id: intoId });
    if (error) return { ok: false, message: dbMessage(error) };
    await logActivity(supabase, "merged", "tag", fromId, `into ${intoId}`);
    updateTag("tags");
    updateTag("news");
    return { ok: true, message: "Tags merged." };
  });
}

export async function deleteTag(id: number): Promise<ActionResult> {
  return act(async () => {
    const { supabase } = await requirePermission("tags.manage");
    const { error } = await supabase.from("tags").delete().eq("id", id);
    if (error) return { ok: false, message: dbMessage(error) };
    updateTag("tags");
    updateTag("news");
    return { ok: true, message: "Tag removed from all articles and deleted." };
  });
}

// ───────────── Media ─────────────

export async function updateMedia(id: number, patch: { alt_text?: string; caption?: string; folder?: string }): Promise<ActionResult> {
  return act(async () => {
    const { supabase } = await requirePermission("media.upload");
    const row = {
      ...(patch.alt_text !== undefined && { alt_text: patch.alt_text.trim().slice(0, 300) || null }),
      ...(patch.caption !== undefined && { caption: patch.caption.trim().slice(0, 400) || null }),
      ...(patch.folder !== undefined && { folder: slugify(patch.folder).slice(0, 40) || "general" }),
    };
    const { error } = await supabase.from("media").update(row).eq("id", id);
    return error ? { ok: false, message: dbMessage(error) } : { ok: true, message: "Saved." };
  });
}

/** Deletes a file. Refuses (unless `force`) when an article still shows it. */
export async function deleteMedia(id: number, force = false): Promise<ActionResult<{ inUse?: number }>> {
  return act(async () => {
    const { supabase } = await requirePermission("media.upload");
    const { data: m } = await supabase.from("media").select("id,path,url").eq("id", id).maybeSingle();
    if (!m) return { ok: false, message: "File not found." };
    if (!force) {
      const { count } = await supabase.from("news").select("id", { count: "exact", head: true }).or(`image_url.eq."${m.url}",content.ilike."%${m.path}%"`);
      if ((count ?? 0) > 0) return { ok: false, code: "in_use", message: `Used in ${count} article(s). Deleting will break those images.`, inUse: count ?? 0 } as ActionResult<{ inUse?: number }>;
    }
    const { data: gone, error: delErr } = await supabase.from("media").delete().eq("id", id).select("id");
    if (delErr) return { ok: false, message: dbMessage(delErr) };
    if (!gone?.length) return { ok: false, message: "You can only delete files you uploaded." };
    // The row delete above is the permission check (own files, or admin). The file itself is removed
    // with the service role so writers can clean up their own uploads too.
    const storage = isServiceRoleConfigured() ? adminClient().storage : supabase.storage;
    await storage.from(MEDIA_BUCKET).remove([m.path, ...allCopyPaths(m.path)]);
    await logActivity(supabase, "deleted", "media", id, m.path);
    return { ok: true, message: "File deleted." };
  });
}

// ───────────── Advertisements ─────────────

export async function saveAd(input: z.input<typeof adSchema>): Promise<ActionResult<{ id: number }>> {
  return act(async () => {
    const { supabase } = await requirePermission("ads.manage");
    const p = adSchema.safeParse(input);
    if (!p.success) return { ok: false, message: firstError(p.error) };
    const { id, ...row } = p.data;
    const r = id ? await supabase.from("ads").update(row).eq("id", id).select("id").single() : await supabase.from("ads").insert(row).select("id").single();
    if (r.error || !r.data) return { ok: false, message: dbMessage(r.error) };
    await logActivity(supabase, id ? "updated" : "created", "ad", r.data.id, row.title);
    updateTag("ads");
    return { ok: true, message: "Advertisement saved.", id: r.data.id };
  });
}

export async function setAdActive(id: number, active: boolean): Promise<ActionResult> {
  return act(async () => {
    const { supabase } = await requirePermission("ads.manage");
    const { error } = await supabase.from("ads").update({ is_active: active }).eq("id", id);
    if (error) return { ok: false, message: dbMessage(error) };
    updateTag("ads");
    return { ok: true, message: active ? "Enabled." : "Disabled." };
  });
}

export async function deleteAd(id: number): Promise<ActionResult> {
  return act(async () => {
    const { supabase } = await requirePermission("ads.manage");
    const { error } = await supabase.from("ads").delete().eq("id", id);
    if (error) return { ok: false, message: dbMessage(error) };
    updateTag("ads");
    return { ok: true, message: "Advertisement deleted." };
  });
}

export type MediaItem = { id: number; url: string; path: string; alt_text: string | null; caption: string | null; width: number | null; height: number | null; size_bytes: number; folder: string; created_at: string; uploaded_by: string | null };

/** Media library page for the picker (newest first). */
export async function listMedia(opts: { q?: string; folder?: string; page?: number; mine?: boolean }): Promise<{ items: MediaItem[]; total: number; folders: string[] }> {
  const { supabase, staff } = await requirePermission("media.upload");
  const page = Math.max(1, opts.page ?? 1);
  let q = supabase.from("media").select("id,url,path,alt_text,caption,width,height,size_bytes,folder,created_at,uploaded_by", { count: "exact" });
  if (opts.folder) q = q.eq("folder", opts.folder);
  if (opts.mine) q = q.eq("uploaded_by", staff.id);
  const term = (opts.q ?? "").replace(/[%_\,()."]/g, " ").trim().slice(0, 80);
  if (term) q = q.or(`path.ilike.%${term}%,alt_text.ilike.%${term}%,caption.ilike.%${term}%`);
  const [{ data, count }, { data: f }] = await Promise.all([
    q.order("created_at", { ascending: false }).range((page - 1) * 40, page * 40 - 1),
    supabase.from("media").select("folder").limit(1000),
  ]);
  return { items: (data ?? []) as MediaItem[], total: count ?? 0, folders: [...new Set((f ?? []).map((r) => r.folder as string))].sort() };
}
