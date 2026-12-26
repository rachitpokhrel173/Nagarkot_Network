import { BACKFILLED } from "@/lib/photo-backfill";
import { copyPath, copyWidthsFor } from "@/lib/photo-copies";
import { MEDIA_BUCKET, SUPABASE_URL } from "@/lib/env";

// Picks the smaller stored copies of a photo. Server components only (keeps the backfill list out of the browser).

const NAMED_WIDTH = /-[0-9a-f]{8}-w(\d+)\.webp$/;

function copiesOf(url: string): { url: string; width: number }[] {
  const base = `${SUPABASE_URL}/storage/v1/object/public/${MEDIA_BUCKET}/`;
  if (!SUPABASE_URL || !url.startsWith(base)) return [];
  const path = url.slice(base.length);
  const width = Number(NAMED_WIDTH.exec(path)?.[1] ?? (Object.hasOwn(BACKFILLED, path) ? BACKFILLED[path] : 0));
  const copies = copyWidthsFor(width).map((w) => ({ url: base + copyPath(path, w), width: w }));
  return copies.length ? [...copies, { url, width }] : [];
}

/** srcset for a photo, or undefined when it has no copies (the browser then loads the original). */
export function photoSrcSet(url: string): string | undefined {
  return copiesOf(url).map((c) => `${c.url} ${c.width}w`).join(", ") || undefined;
}

/** Smallest version, for avatars. */
export const photoThumb = (url: string): string => copiesOf(url)[0]?.url ?? url;

/** Adds the copies to photos inside article HTML. Input must already be sanitised. */
export function withPhotoCopies(html: string): string {
  return html.replace(/<img src="([^"]+)"/g, (tag, src: string) => {
    const set = photoSrcSet(src);
    return set ? `${tag} srcset="${set}" sizes="(max-width:1024px) 100vw, 760px"` : tag;
  });
}
