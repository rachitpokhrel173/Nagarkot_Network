// Smaller copies of uploaded photos, stored beside the original in Supabase Storage.
//   original  2026/12/name-1a2b3c4d-w2000.webp
//   copies    2026/12/name-1a2b3c4d-w2000.480.webp, 2026/12/name-1a2b3c4d-w2000.1080.webp
// The original's width is part of its name, so the site knows which copies exist without a lookup.
// This file has no imports: scripts/backfill-photo-copies.mjs loads it directly in Node.

/** 480: thumbnails and small cards. 1080: full-width photos on phones (about 360-412 px at 2.6-3x). */
export const COPY_WIDTHS = [480, 1080] as const;
export const COPY_QUALITY = 75;

/** Copies are only made when they are smaller than the original. */
export const copyWidthsFor = (originalWidth: number): number[] => COPY_WIDTHS.filter((w) => w < originalWidth);

export const copyPath = (path: string, width: number): string => path.replace(/\.webp$/, `.${width}.webp`);

/** Every copy a file could have, for deleting. Empty for formats that never get copies (animated GIF). */
export const allCopyPaths = (path: string): string[] => (path.endsWith(".webp") ? COPY_WIDTHS.map((w) => copyPath(path, w)) : []);
