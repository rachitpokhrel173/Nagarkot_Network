import NepaliDate from "nepali-date-converter";

const NE_DIGITS = "०१२३४५६७८९";
export const toNepaliDigits = (v: string | number) => String(v).replace(/[0-9]/g, (d) => NE_DIGITS[+d]);

const TZ = "Asia/Kathmandu";
const NPT_OFFSET_MS = 345 * 60_000;

const BS_MONTHS = ["बैशाख", "जेठ", "असार", "साउन", "भदौ", "असोज", "कात्तिक", "मंसिर", "पुस", "माघ", "फागुन", "चैत"];
const NE_WEEKDAYS = ["आइतबार", "सोमबार", "मंगलबार", "बुधबार", "बिहीबार", "शुक्रबार", "शनिबार"];

/** Calendar parts of an instant as seen in Nepal, independent of the server's timezone */
function nepalParts(d: Date) {
  const n = new Date(d.getTime() + NPT_OFFSET_MS);
  return { y: n.getUTCFullYear(), m: n.getUTCMonth(), day: n.getUTCDate(), wd: n.getUTCDay(), h: n.getUTCHours(), min: n.getUTCMinutes() };
}

/** Bikram Sambat date, e.g. "२१ मंसिर २०८३" (optionally with weekday) */
export function bsDate(input: string | Date | null | undefined, opts: { weekday?: boolean; time?: boolean } = {}) {
  if (!input) return "";
  const d = typeof input === "string" ? new Date(input) : input;
  if (Number.isNaN(d.getTime())) return "";
  const p = nepalParts(d);
  // NepaliDate reads local calendar fields, so build a local date from the Nepal calendar parts
  const bs = new NepaliDate(new Date(p.y, p.m, p.day, 12));
  let s = `${toNepaliDigits(bs.getDate())} ${BS_MONTHS[bs.getMonth()]} ${toNepaliDigits(bs.getYear())}`;
  if (opts.weekday) s = `${NE_WEEKDAYS[p.wd]}, ${s}`;
  if (opts.time) s += `, ${toNepaliDigits(String(p.h).padStart(2, "0"))}:${toNepaliDigits(String(p.min).padStart(2, "0"))}`;
  return s;
}

/** English (AD) date in Nepal time, e.g. "Monday, 7 December 2026" */
export function adDate(input: string | Date, weekday = false) {
  const d = typeof input === "string" ? new Date(input) : input;
  return d.toLocaleDateString("en-GB", { timeZone: TZ, day: "numeric", month: "long", year: "numeric", ...(weekday ? { weekday: "long" } : {}) });
}

/** Article dates are shown in BS, which is what Nepali readers expect */
export const formatDate = (iso: string | null | undefined, withTime = false) => bsDate(iso, { time: withTime });

/** "५ मिनेट अगाडि" style for recent items, BS date otherwise */
export function relativeNe(iso: string | null | undefined, now = Date.now()) {
  if (!iso) return "";
  const diff = Math.max(0, now - new Date(iso).getTime()) / 60_000;
  if (diff < 1) return "भर्खरै";
  if (diff < 60) return `${toNepaliDigits(Math.floor(diff))} मिनेट अगाडि`;
  if (diff < 24 * 60) return `${toNepaliDigits(Math.floor(diff / 60))} घण्टा अगाडि`;
  return bsDate(iso);
}

export function startOfTodayNepal() {
  return new Date(Math.floor((Date.now() + NPT_OFFSET_MS) / 864e5) * 864e5 - NPT_OFFSET_MS);
}
export const isFuture = (iso: string | null | undefined) => Boolean(iso && new Date(iso).getTime() > Date.now());

// ───────────── text helpers ─────────────

/** Plain text from HTML or text content */
export const plainText = (s: string | null | undefined) =>
  (s ?? "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&[a-z]+;/g, " ").replace(/\s+/g, " ").trim();

export function excerptOf(n: { excerpt?: string | null; content?: string | null }, len = 160) {
  const text = n.excerpt?.trim() || plainText(n.content);
  return text.length > len ? text.slice(0, len).trimEnd() + "…" : text;
}

export const countWords = (text: string) => (text.trim() ? text.trim().split(/\s+/).length : 0);

/** Nepali news reads at roughly 180 words a minute */
export const readingMinutes = (text: string) => Math.max(1, Math.round(countWords(plainText(text)) / 180));

/**
 * URL slug. Keeps Devanagari letters and vowel signs (so Nepali slugs work), latin letters and digits;
 * mirrors public.make_slug() in the database.
 */
export function slugify(src: string, max = 90) {
  return src
    .toLowerCase()
    .normalize("NFC")
    .replace(/[^a-z0-9ऀ-ॿ]+/g, "-")
    .slice(0, max)
    .replace(/^-+|-+$/g, "");
}

export const newsPath = (n: { slug: string | null; id: number }) => `/news/${encodeURIComponent(n.slug || String(n.id))}`;
export const categoryPath = (slug: string) => `/category/${slug}`;
export const authorPath = (slug: string) => `/author/${encodeURIComponent(slug)}`;
export const tagPath = (slug: string) => `/tag/${encodeURIComponent(slug)}`;

/** Split legacy plain-text content into paragraphs */
export const paragraphs = (content: string) =>
  content
    .split(/\r?\n\s*\r?\n|\r?\n/)
    .map((p) => p.trim())
    .filter(Boolean);

export function formatBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

/** YouTube/Facebook video URL → embeddable URL, or null when unsupported */
export function videoEmbedUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\.|^m\./, "");
    let id: string | null = null;
    if (host === "youtu.be") id = u.pathname.slice(1);
    else if (host === "youtube.com" || host === "youtube-nocookie.com") {
      id = u.searchParams.get("v") ?? (u.pathname.match(/^\/(?:embed|shorts|live)\/([\w-]{6,})/)?.[1] ?? null);
    }
    if (id && /^[\w-]{6,20}$/.test(id)) return `https://www.youtube-nocookie.com/embed/${id}`;
    if (host === "facebook.com" || host === "fb.watch") {
      return `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(url)}&show_text=false`;
    }
  } catch {}
  return null;
}
