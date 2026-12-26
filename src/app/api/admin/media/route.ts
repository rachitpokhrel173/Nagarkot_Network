import sharp from "sharp";
import { currentStaff } from "@/lib/auth";
import { can } from "@/lib/roles";
import { MEDIA_BUCKET } from "@/lib/env";
import { slugify } from "@/lib/format";
import { COPY_QUALITY, copyPath, copyWidthsFor } from "@/lib/photo-copies";

// Image upload for the media library and editor. Every file is decoded and re-encoded on the server:
// that proves it is a real image (SVG and other formats are refused), strips EXIF/GPS metadata,
// fixes rotation, caps the size and converts to WebP for fast pages. Smaller copies are stored next to
// each photo so phones do not download the full size (see lib/photo-copies.ts).

const MAX_BYTES = 10 * 1024 * 1024;
const MAX_FILES = 20;
const ALLOWED = new Set(["jpeg", "png", "webp", "gif", "avif", "heif"]);
const MAX_WIDTH = 2000;

/** An unparseable Origin (e.g. "null" from a sandboxed frame) counts as foreign. */
function sameHost(origin: string, url: string): boolean {
  try {
    return new URL(origin).host === new URL(url).host;
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  const { supabase, staff } = await currentStaff();
  if (!staff) return Response.json({ error: "Please sign in again." }, { status: 401 });
  if (staff.mustChangePassword) return Response.json({ error: "Change your temporary password first (My profile)." }, { status: 403 });
  if (!can(staff.role, "media.upload")) return Response.json({ error: "You don't have permission to upload." }, { status: 403 });
  // Same-origin only (CSRF protection for this cookie-authenticated endpoint)
  const origin = request.headers.get("origin");
  if (origin && !sameHost(origin, request.url)) return Response.json({ error: "Bad origin." }, { status: 403 });

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return Response.json({ error: "Upload could not be read." }, { status: 400 });
  }
  const folder = slugify(String(form.get("folder") ?? "general")).slice(0, 40) || "general";
  const files = form.getAll("files").filter((f): f is File => f instanceof File).slice(0, MAX_FILES);
  if (!files.length) return Response.json({ error: "No files." }, { status: 400 });

  const results: { ok: boolean; name: string; error?: string; item?: unknown }[] = [];
  for (const file of files) {
    try {
      if (file.size > MAX_BYTES) throw new Error("File is larger than 10 MB.");
      const input = Buffer.from(await file.arrayBuffer());
      const meta = await sharp(input, { animated: true, limitInputPixels: 80_000_000 }).metadata();
      if (!meta.format || !ALLOWED.has(meta.format)) throw new Error("Only JPEG, PNG, WebP, GIF or AVIF images are allowed.");

      const animated = meta.format === "gif" && (meta.pages ?? 1) > 1;
      const pipeline = sharp(input, { animated, limitInputPixels: 80_000_000 }).rotate().resize({ width: MAX_WIDTH, withoutEnlargement: true });
      const { data, info } = animated
        ? await pipeline.gif().toBuffer({ resolveWithObject: true })
        : await pipeline.webp({ quality: 82 }).toBuffer({ resolveWithObject: true });
      const ext = animated ? "gif" : "webp";
      const contentType = animated ? "image/gif" : "image/webp";

      const d = new Date();
      const base = slugify(file.name.replace(/\.[^.]+$/, "")).slice(0, 50) || "image";
      const path = `${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, "0")}/${base}-${crypto.randomUUID().slice(0, 8)}${animated ? "" : `-w${info.width}`}.${ext}`;

      const outputs = [{ path, data }];
      if (!animated) {
        for (const w of copyWidthsFor(info.width)) {
          outputs.push({ path: copyPath(path, w), data: await sharp(data).resize({ width: w }).webp({ quality: COPY_QUALITY }).toBuffer() });
        }
      }
      const paths = outputs.map((o) => o.path);
      const ups = await Promise.all(
        outputs.map((o) => supabase.storage.from(MEDIA_BUCKET).upload(o.path, o.data, { contentType, cacheControl: "31536000", upsert: false })),
      );
      if (ups.some((u) => u.error)) {
        await supabase.storage.from(MEDIA_BUCKET).remove(paths);
        throw new Error("Storage refused the file.");
      }
      const url = supabase.storage.from(MEDIA_BUCKET).getPublicUrl(path).data.publicUrl;
      const height = animated && info.pageHeight ? info.pageHeight : info.height;
      const { data: row, error } = await supabase
        .from("media")
        .insert({ path, url, mime_type: contentType, size_bytes: data.length, width: info.width, height, folder, uploaded_by: staff.id, alt_text: null })
        .select("*")
        .single();
      if (error) {
        await supabase.storage.from(MEDIA_BUCKET).remove(paths);
        throw new Error("Could not record the file.");
      }
      results.push({ ok: true, name: file.name, item: row });
    } catch (e) {
      const msg = e instanceof Error && !/Input buffer|unsupported image|corrupt/i.test(e.message) ? e.message : "Not a valid image file.";
      results.push({ ok: false, name: file.name, error: msg });
    }
  }
  return Response.json({ results });
}
