"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { AlertTriangle, CheckCircle2, ExternalLink, Eye, History, ImagePlus, Share2, Trash2, X } from "lucide-react";
import { restoreRevision, saveNews, similarHeadlines } from "@/app/admin/_actions/news";
import { cancelFacebookShare, retryFacebook } from "@/app/admin/_actions/facebook";
import { STATUS_LABEL, STATUS_STYLE, type NewsStatus } from "@/lib/roles";
import { newsPath, readingMinutes, slugify } from "@/lib/format";
import { buildFacebookMessage, type FacebookSettings } from "@/lib/facebook/message";
import { SITE_URL } from "@/lib/env";
import type { NewsInput } from "@/lib/validation";
import { RichEditor, type EditorStats } from "./RichEditor";
import { MediaPicker } from "./MediaPicker";
import { ConfirmButton, Notice, Spinner, Toggle } from "./ui";

// ─────────── types ───────────

export type EditorArticle = {
  id: number;
  slug: string;
  title: string;
  title_en: string | null;
  excerpt: string | null;
  content: string; // HTML (legacy plain text is converted on the server before it gets here)
  category_id: number | null;
  tags: string[];
  author_id: string | null;
  author_name: string | null;
  image_url: string | null;
  image_caption: string | null;
  image_alt: string | null;
  gallery: { url: string; caption?: string; alt?: string }[];
  video_url: string | null;
  seo_title: string | null;
  seo_description: string | null;
  seo_keywords: string | null;
  status: NewsStatus;
  published_at: string | null;
  updated_at: string;
  is_featured: boolean;
  is_breaking: boolean;
  is_editors_pick: boolean;
  is_exclusive: boolean;
  allow_comments: boolean;
  created_by: string | null;
};

export type EditorPerms = { publish: boolean; approve: boolean; flags: boolean; editAny: boolean; facebook: boolean };
export type FbPublication = { status: string; fb_post_url: string | null; last_error: string | null; share_after: string | null; attempts: number; post_type: string; message: string } | null;
export type Revision = { id: number; title: string; created_at: string; editor: string | null };

type Props = {
  article: EditorArticle | null;
  categories: { id: number; name: string }[];
  authors: { id: string; full_name: string }[];
  me: { id: string; name: string };
  perms: EditorPerms;
  fbSettings: FacebookSettings;
  fbConnected: boolean;
  fbPublication: FbPublication;
  revisions: Revision[];
};

// ─────────── Nepal time helpers (inputs are in Nepal time, storage is UTC ISO) ───────────

const NPT = "+05:45";
function toNepalInput(iso: string | null): string {
  if (!iso) return "";
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kathmandu", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(iso));
  const g = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  return `${g("year")}-${g("month")}-${g("day")}T${g("hour")}:${g("minute")}`;
}
const fromNepalInput = (v: string) => (v ? new Date(`${v}:00${NPT}`).toISOString() : null);
const fmtNepal = (iso: string) => new Date(iso).toLocaleString("en-GB", { timeZone: "Asia/Kathmandu", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

const WRITER_STATUSES: NewsStatus[] = ["draft", "pending_review"];

type Form = Omit<EditorArticle, "id" | "slug" | "updated_at" | "status" | "created_by" | "published_at"> & { slug: string };

function initialForm(a: EditorArticle | null, me: Props["me"], canFlag: boolean): Form {
  return {
    title: a?.title ?? "",
    title_en: a?.title_en ?? "",
    excerpt: a?.excerpt ?? "",
    content: a?.content ?? "",
    category_id: a?.category_id ?? null,
    tags: a?.tags ?? [],
    author_id: a ? a.author_id : me.id,
    author_name: a ? a.author_name : me.name,
    image_url: a?.image_url ?? "",
    image_caption: a?.image_caption ?? "",
    image_alt: a?.image_alt ?? "",
    gallery: a?.gallery ?? [],
    video_url: a?.video_url ?? "",
    seo_title: a?.seo_title ?? "",
    seo_description: a?.seo_description ?? "",
    seo_keywords: a?.seo_keywords ?? "",
    // New articles start as breaking + featured; an existing article keeps whatever was saved
    is_featured: a ? a.is_featured : canFlag,
    is_breaking: a ? a.is_breaking : canFlag,
    is_editors_pick: a?.is_editors_pick ?? false,
    is_exclusive: a?.is_exclusive ?? false,
    allow_comments: a?.allow_comments ?? true,
    slug: a?.slug ?? "",
  };
}

// ─────────── component ───────────

export function NewsEditor(props: Props) {
  const { article, categories, authors, me, perms, fbSettings, fbConnected, fbPublication, revisions } = props;
  const router = useRouter();
  const [form, setForm] = useState<Form>(() => initialForm(article, me, perms.flags));
  const [id, setId] = useState<number | null>(article?.id ?? null);
  const [savedSlug, setSavedSlug] = useState(article?.slug ?? "");
  const [status, setStatus] = useState<NewsStatus>(article?.status ?? "draft");
  const [publishedAt, setPublishedAt] = useState<string | null>(article?.published_at ?? null);
  const [updatedAt, setUpdatedAt] = useState<string | null>(article?.updated_at ?? null);
  const [slugTouched, setSlugTouched] = useState(Boolean(article));
  const [schedule, setSchedule] = useState(() => toNepalInput(article?.status === "scheduled" ? article.published_at : null));
  const [stats, setStats] = useState<EditorStats>({ words: 0, characters: 0 });
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [fbResult, setFbResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [conflict, setConflict] = useState(false);
  const [autosavedAt, setAutosavedAt] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();
  const [picker, setPicker] = useState<null | "featured" | "gallery">(null);
  const [similar, setSimilar] = useState<{ id: number; title: string; status: string }[]>([]);

  // Facebook share options
  const [fbShare, setFbShare] = useState(false);
  const [fbWhen, setFbWhen] = useState<"now" | "with_article" | "later">("with_article");
  const [fbLater, setFbLater] = useState("");
  const [fbType, setFbType] = useState<"link" | "photo">(fbSettings.default_post_type);
  const [fbMessage, setFbMessage] = useState("");
  const [fbMessageTouched, setFbMessageTouched] = useState(false);

  const dirty = useRef(false);
  const version = useRef(0);
  const set = <K extends keyof Form>(key: K, value: Form[K]) => {
    dirty.current = true;
    version.current++;
    setForm((f) => ({ ...f, [key]: value }));
  };

  const isNew = id === null;
  const live = (status === "published" || status === "scheduled") && Boolean(publishedAt);
  const lockedForWriter = !perms.publish && !WRITER_STATUSES.includes(status);
  const minutes = useMemo(() => readingMinutes(form.content), [form.content]);

  // Slug follows the headline until edited by hand (new articles only).
  const autoSlug = slugify(form.title_en || form.title);
  const slug = slugTouched ? form.slug : autoSlug;

  // Default Facebook caption tracks the article until edited by hand.
  const defaultCaption = buildFacebookMessage({ title: form.title || "…", excerpt: form.excerpt, slug: savedSlug || slug || null, id: id ?? 0 }, fbSettings);
  const caption = fbMessageTouched ? fbMessage : defaultCaption;

  // ── duplicate-headline warning ──
  useEffect(() => {
    const t = form.title.trim();
    if (t.length < 8) return;
    const timer = setTimeout(() => {
      similarHeadlines(t, id ?? undefined).then(setSimilar, () => {});
    }, 700);
    return () => clearTimeout(timer);
  }, [form.title, id]);

  // ── leave-page guard ──
  useEffect(() => {
    const onLeave = (e: BeforeUnloadEvent) => {
      if (dirty.current) e.preventDefault();
    };
    window.addEventListener("beforeunload", onLeave);
    return () => window.removeEventListener("beforeunload", onLeave);
  }, []);

  const payload = useCallback(
    (target: NewsStatus, opts: { autosave?: boolean; withFacebook?: boolean; now?: boolean } = {}): NewsInput => {
      const publishTime = target === "published" || target === "scheduled" ? (schedule ? fromNepalInput(schedule) : target === "published" && status === "published" ? publishedAt : null) : publishedAt;
      return {
        id: id ?? undefined,
        title: form.title,
        title_en: form.title_en || undefined,
        excerpt: form.excerpt || undefined,
        content: form.content,
        category_id: form.category_id,
        tags: form.tags,
        author_id: form.author_id,
        author_name: form.author_name || undefined,
        image_url: form.image_url || "",
        image_caption: form.image_caption || undefined,
        image_alt: form.image_alt || undefined,
        gallery: form.gallery,
        video_url: form.video_url || "",
        seo_title: form.seo_title || undefined,
        seo_description: form.seo_description || undefined,
        seo_keywords: form.seo_keywords || undefined,
        slug: slug || "",
        status: target,
        published_at: publishTime,
        is_featured: form.is_featured,
        is_breaking: form.is_breaking,
        is_editors_pick: form.is_editors_pick,
        is_exclusive: form.is_exclusive,
        allow_comments: form.allow_comments,
        expected_updated_at: updatedAt,
        autosave: opts.autosave,
        publish_now: opts.now || undefined,
        facebook:
          opts.withFacebook && fbShare && perms.facebook
            ? { share: true, when: fbWhen, later_at: fbWhen === "later" ? fromNepalInput(fbLater) : null, post_type: fbType, message: caption }
            : undefined,
      };
    },
    [form, id, slug, schedule, status, publishedAt, updatedAt, fbShare, fbWhen, fbLater, fbType, caption, perms.facebook],
  );

  const applySaved = (r: { id: number; slug: string; status: NewsStatus; updated_at: string }, savedVersion: number) => {
    const wasNew = id === null;
    setId(r.id);
    setSavedSlug(r.slug);
    setStatus(r.status);
    setUpdatedAt(r.updated_at);
    setSlugTouched(true);
    setForm((f) => ({ ...f, slug: r.slug }));
    if (version.current === savedVersion) dirty.current = false;
    if (wasNew) window.history.replaceState(null, "", `/admin/news/${r.id}`);
  };

  const save = (target: NewsStatus, now = false) => {
    setResult(null);
    setFbResult(null);
    const v = version.current;
    startSaving(async () => {
      const r = await saveNews(payload(target, { withFacebook: true, now }));
      if (!r.ok) {
        if (r.code === "conflict") setConflict(true);
        setResult(r);
        return;
      }
      applySaved(r, v);
      if (now) setSchedule("");
      setPublishedAt(target === "published" || target === "scheduled" ? (now ? new Date().toISOString() : (payload(target).published_at ?? new Date().toISOString())) : publishedAt);
      setResult({ ok: true, message: r.message });
      if (r.facebook) {
        setFbResult(r.facebook);
        setFbShare(false);
      }
      router.refresh();
    });
  };

  // ── autosave (drafts and articles awaiting review only) ──
  useEffect(() => {
    const timer = setInterval(async () => {
      if (!dirty.current || saving || conflict) return;
      if (!WRITER_STATUSES.includes(status)) return;
      if (form.title.trim().length < 3) return;
      const v = version.current;
      const r = await saveNews(payload(status, { autosave: true }));
      if (r.ok) {
        applySaved(r, v);
        setAutosavedAt(new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }));
      } else if (r.code === "conflict") setConflict(true);
    }, 30_000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [payload, status, saving, conflict, form.title]);

  const scheduledFuture = schedule && new Date(`${schedule}:00${NPT}`) > new Date();
  const missingForPublish = [!form.title.trim() && "headline", stats.words < 3 && "article text", !form.category_id && "category"].filter(Boolean) as string[];

  /** Phone action bar: jump to whatever still blocks publishing. */
  const goTo = (what: string) => {
    const el = what === "article text" ? document.querySelector<HTMLElement>(".ProseMirror") : document.getElementById(what === "headline" ? "title" : what);
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
    el?.focus({ preventScroll: true });
  };
  const onSite = status === "published" || status === "scheduled";
  const primary = perms.publish
    ? {
        label: scheduledFuture ? (status === "scheduled" ? "Update schedule" : "Schedule") : status === "published" ? "Update" : "Publish",
        disabled: saving || conflict || missingForPublish.length > 0,
        run: () => save(scheduledFuture ? "scheduled" : "published"),
      }
    : {
        label: status === "pending_review" ? "Update submission" : "Submit for review",
        disabled: saving || conflict || lockedForWriter || missingForPublish.length > 0,
        run: () => save("pending_review"),
      };

  // ─────────── render ───────────
  return (
    <div className="pb-44 xl:pb-24">
      {/* header */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link href="/admin/news" className="text-sm text-muted hover:text-ink">← News</Link>
          <span className={`badge ${STATUS_STYLE[status]}`}>{STATUS_LABEL[status]}</span>
          {status === "scheduled" && publishedAt && <span className="text-xs text-muted">for {fmtNepal(publishedAt)}</span>}
          {autosavedAt && <span className="text-xs text-muted">Autosaved {autosavedAt}</span>}
        </div>
        <div className="flex items-center gap-2">
          {id && live && savedSlug && status === "published" && (
            <a href={newsPath({ slug: savedSlug, id })} target="_blank" rel="noopener" className="btn btn-sm"><ExternalLink className="h-4 w-4" /> View live</a>
          )}
          {id && (
            <a href={`/admin/news/${id}/preview`} target="_blank" className="btn btn-sm" title="Shows the last saved version"><Eye className="h-4 w-4" /> Preview</a>
          )}
        </div>
      </div>

      {conflict && (
        <div role="alert" className="mb-4 flex items-start gap-2 rounded-lg border border-red-300 bg-red-50 p-4 text-sm text-red-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <strong>Someone else saved this article while you were editing.</strong> Saving now would overwrite their work, so it is blocked.
            Copy anything you need from the editor, then <button type="button" className="font-semibold underline" onClick={() => window.location.reload()}>reload the latest version</button>.
          </div>
        </div>
      )}
      {lockedForWriter && (
        <p className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">This article is with the editors ({STATUS_LABEL[status]}). Only an editor can change it now.</p>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        {/* ───── main column ───── */}
        <div className="min-w-0 space-y-5">
          <div className="card space-y-4 p-5">
            <div>
              <label htmlFor="title" className="label">Headline (Nepali) *</label>
              <textarea
                id="title"
                rows={2}
                value={form.title}
                onChange={(e) => set("title", e.target.value.replace(/\n/g, " "))}
                placeholder="शीर्षक लेख्नुहोस्"
                className="input resize-none font-[family-name:var(--font-head)] text-xl font-bold leading-snug"
                maxLength={300}
              />
              <div className="mt-1 flex justify-between text-xs text-muted">
                <span>{form.title.length > 110 ? "Long headlines are cut off in Google and Facebook. Aim for under 100 characters." : ""}</span>
                <span className="tabular-nums">{form.title.length}/300</span>
              </div>
              {similar.length > 0 && (
                <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                  <div className="mb-1 flex items-center gap-1.5 font-semibold"><AlertTriangle className="h-4 w-4" /> Similar headlines already exist. Check this isn&apos;t a duplicate:</div>
                  <ul className="ml-5 list-disc space-y-0.5">
                    {similar.map((s) => (
                      <li key={s.id}><Link href={`/admin/news/${s.id}`} target="_blank" className="underline">{s.title}</Link> <span className="text-xs">({STATUS_LABEL[s.status as NewsStatus] ?? s.status})</span></li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="min-w-0">
                <label htmlFor="title_en" className="label">English headline <span className="font-normal text-muted">(optional, used for the URL)</span></label>
                <input id="title_en" value={form.title_en ?? ""} onChange={(e) => set("title_en", e.target.value)} className="input" maxLength={300} />
              </div>
              <div className="min-w-0">
                <label htmlFor="slug" className="label">URL slug</label>
                <input
                  id="slug"
                  value={slug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    set("slug", e.target.value.toLowerCase().replace(/\s+/g, "-"));
                  }}
                  className="input font-mono text-sm"
                  maxLength={120}
                />
                <p className="hint break-all">{SITE_URL.replace(/^https?:\/\//, "")}/news/{slug || "…"}</p>
                {status === "published" && savedSlug && slug !== savedSlug && <p className="hint text-amber-700">The old address will redirect to the new one.</p>}
              </div>
            </div>
            <div>
              <label htmlFor="excerpt" className="label">Summary <span className="font-normal text-muted">(shown on cards, Google, Facebook)</span></label>
              <textarea id="excerpt" rows={2} value={form.excerpt ?? ""} onChange={(e) => set("excerpt", e.target.value)} className="input" maxLength={600} />
              <p className="hint text-right tabular-nums">{(form.excerpt ?? "").length}/600</p>
            </div>
          </div>

          <div>
            <RichEditor initialHtml={article?.content ?? ""} onChange={(html) => set("content", html)} onStats={setStats} />
            <p className="mt-1.5 text-xs text-muted">About {minutes} min read</p>
          </div>

          {/* gallery + video */}
          <div className="card space-y-4 p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-bold">Photo gallery <span className="text-sm font-normal text-muted">(optional)</span></h2>
              <button type="button" className="btn btn-sm" onClick={() => setPicker("gallery")}><ImagePlus className="h-4 w-4" /> Add photo</button>
            </div>
            {form.gallery.length === 0 ? (
              <p className="text-sm text-muted">Add photos to show a gallery below the article.</p>
            ) : (
              <ul className="space-y-3">
                {form.gallery.map((g, i) => (
                  <li key={`${g.url}-${i}`} className="flex gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={g.url} alt="" className="h-16 w-24 shrink-0 rounded object-cover" />
                    <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-2">
                      <input value={g.caption ?? ""} placeholder="Caption" aria-label="Caption" className="input" onChange={(e) => set("gallery", form.gallery.map((x, j) => (j === i ? { ...x, caption: e.target.value } : x)))} />
                      <input value={g.alt ?? ""} placeholder="Describe the image (alt text)" aria-label="Alt text" className="input" onChange={(e) => set("gallery", form.gallery.map((x, j) => (j === i ? { ...x, alt: e.target.value } : x)))} />
                    </div>
                    <div className="flex flex-col gap-1">
                      <button type="button" className="btn-ghost btn-sm" aria-label="Move up" disabled={i === 0} onClick={() => { const g2 = [...form.gallery]; [g2[i - 1], g2[i]] = [g2[i], g2[i - 1]]; set("gallery", g2); }}>↑</button>
                      <button type="button" className="btn-ghost btn-sm" aria-label="Remove" onClick={() => set("gallery", form.gallery.filter((_, j) => j !== i))}><X className="h-4 w-4" /></button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <div>
              <label htmlFor="video" className="label">Video (YouTube or Facebook video address)</label>
              <input id="video" value={form.video_url ?? ""} onChange={(e) => set("video_url", e.target.value)} placeholder="https://www.youtube.com/watch?v=…" className="input" />
            </div>
          </div>

          {/* SEO */}
          <details className="card group p-5" open={Boolean(form.seo_title || form.seo_description)}>
            <summary className="cursor-pointer font-bold">Search engine &amp; sharing (SEO)</summary>
            <div className="mt-4 space-y-4">
              <div className="rounded-lg border border-line p-3">
                <div className="truncate text-xs text-emerald-800">{SITE_URL.replace(/^https?:\/\//, "")} › news › {slug || "…"}</div>
                <div className="truncate text-lg text-[#1a0dab]">{form.seo_title || form.title || "Headline"}</div>
                <div className="line-clamp-2 text-sm text-muted">{form.seo_description || form.excerpt || "Summary shown in Google results."}</div>
              </div>
              <div>
                <label htmlFor="seo_title" className="label">SEO title</label>
                <input id="seo_title" value={form.seo_title ?? ""} onChange={(e) => set("seo_title", e.target.value)} placeholder={form.title} className="input" maxLength={120} />
                <p className={`hint text-right tabular-nums ${(form.seo_title ?? "").length > 65 ? "text-amber-700" : ""}`}>{(form.seo_title ?? "").length}/65 recommended</p>
              </div>
              <div>
                <label htmlFor="seo_description" className="label">Meta description</label>
                <textarea id="seo_description" rows={2} value={form.seo_description ?? ""} onChange={(e) => set("seo_description", e.target.value)} placeholder={form.excerpt ?? ""} className="input" maxLength={320} />
                <p className={`hint text-right tabular-nums ${(form.seo_description ?? "").length > 160 ? "text-amber-700" : ""}`}>{(form.seo_description ?? "").length}/160 recommended</p>
              </div>
              <div>
                <label htmlFor="seo_keywords" className="label">Keywords <span className="font-normal text-muted">(comma separated)</span></label>
                <input id="seo_keywords" value={form.seo_keywords ?? ""} onChange={(e) => set("seo_keywords", e.target.value)} className="input" maxLength={300} />
              </div>
            </div>
          </details>
        </div>

        {/* ───── sidebar ───── */}
        <aside className="min-w-0 space-y-5">
          {/* publish box */}
          <div id="publish-box" className="card scroll-mt-20 space-y-3 p-5">
            <h2 className="font-bold">Publish</h2>
            {perms.publish && (
              <div>
                <label htmlFor="schedule" className="label">Publish time (Nepal time)</label>
                <input id="schedule" type="datetime-local" value={schedule} onChange={(e) => { setSchedule(e.target.value); dirty.current = true; }} className="input" />
                <p className="hint">{schedule ? (scheduledFuture ? "Future time: the article will be scheduled." : "Past time: it will be published with this date.") : status === "published" ? "Keeps the original publish time." : "Empty = publish immediately."}</p>
              </div>
            )}
            {missingForPublish.length > 0 && perms.publish && <p className="text-xs text-muted">Before publishing add: {missingForPublish.join(", ")}.</p>}
            <Notice result={result} sticky={!result?.ok} />
            <div className="flex flex-col gap-2">
              {perms.publish ? (
                <>
                  <button type="button" className="btn-brand" disabled={saving || conflict || missingForPublish.length > 0} onClick={() => save(scheduledFuture ? "scheduled" : "published")}>
                    {saving ? <Spinner /> : null}
                    {scheduledFuture ? (status === "scheduled" ? "Update schedule" : "Schedule") : status === "published" ? "Update article" : "Publish now"}
                  </button>
                  {(scheduledFuture || status === "scheduled") && (
                    <button type="button" className="btn" disabled={saving || conflict || missingForPublish.length > 0} onClick={() => save("published", true)}>
                      Publish now (ignore scheduled time)
                    </button>
                  )}
                  {status === "pending_review" && perms.approve && (
                    <button type="button" className="btn" disabled={saving || conflict} onClick={() => save("approved")}>Approve (publish later)</button>
                  )}
                  {status === "published" || status === "scheduled" ? (
                    <ConfirmButton className="btn" question="Take this article off the website?" confirmLabel="Unpublish" onConfirm={() => save("draft")} disabled={saving || conflict}>
                      Unpublish (back to draft)
                    </ConfirmButton>
                  ) : (
                    <button type="button" className="btn" disabled={saving || conflict || !form.title.trim()} onClick={() => save(status === "approved" ? "approved" : "draft")}>
                      Save {status === "approved" ? "" : "draft"}
                    </button>
                  )}
                </>
              ) : (
                <>
                  <button type="button" className="btn-brand" disabled={saving || conflict || lockedForWriter || missingForPublish.length > 0} onClick={() => save("pending_review")}>
                    {saving ? <Spinner /> : null}
                    {status === "pending_review" ? "Update submission" : "Submit for review"}
                  </button>
                  <button type="button" className="btn" disabled={saving || conflict || lockedForWriter || !form.title.trim()} onClick={() => save("draft")}>Save draft</button>
                </>
              )}
            </div>
            <p className="text-xs text-muted">{stats.words.toLocaleString("en-IN")} words · {minutes} min read{isNew ? "" : ` · ID ${id}`}</p>
          </div>

          {/* facebook */}
          {perms.facebook && (
            <div className="card space-y-3 p-5">
              <h2 className="flex items-center gap-2 font-bold"><Share2 className="h-4 w-4" /> Facebook</h2>
              <Notice result={fbResult} sticky />
              <FacebookPanel
                pub={fbPublication}
                articleId={id}
                connected={fbConnected}
                hasImage={Boolean(form.image_url)}
                share={fbShare}
                setShare={setFbShare}
                when={fbWhen}
                setWhen={setFbWhen}
                later={fbLater}
                setLater={setFbLater}
                type={fbType}
                setType={setFbType}
                caption={caption}
                setCaption={(v) => { setFbMessageTouched(true); setFbMessage(v); }}
                resetCaption={() => { setFbMessageTouched(false); setFbMessage(""); }}
                captionTouched={fbMessageTouched}
                scheduled={Boolean(scheduledFuture) || status === "scheduled"}
                canPublish={perms.publish}
                onResult={(r) => { setFbResult(r); router.refresh(); }}
              />
            </div>
          )}

          {/* category, tags, author */}
          <div className="card space-y-4 p-5">
            <div>
              <label htmlFor="category" className="label">Category *</label>
              <select id="category" value={form.category_id ?? ""} onChange={(e) => set("category_id", e.target.value ? Number(e.target.value) : null)} className="input">
                <option value="">Choose…</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <TagInput tags={form.tags} onChange={(t) => set("tags", t)} />
            {perms.editAny ? (
              <div>
                <label htmlFor="author" className="label">Author</label>
                <select
                  id="author"
                  value={form.author_id ?? ""}
                  onChange={(e) => {
                    const a = authors.find((x) => x.id === e.target.value);
                    set("author_id", e.target.value || null);
                    if (a) set("author_name", a.full_name);
                  }}
                  className="input"
                >
                  <option value="">No staff profile (byline only)</option>
                  {authors.map((a) => <option key={a.id} value={a.id}>{a.full_name}</option>)}
                </select>
              </div>
            ) : null}
            <div>
              <label htmlFor="byline" className="label">Byline <span className="font-normal text-muted">(name shown on the article)</span></label>
              <input id="byline" value={form.author_name ?? ""} onChange={(e) => set("author_name", e.target.value)} className="input" maxLength={120} placeholder="e.g. संवाददाता" />
            </div>
          </div>

          {/* featured image */}
          <div className="card space-y-3 p-5">
            <h2 className="font-bold">Featured image</h2>
            {form.image_url ? (
              <div className="space-y-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={form.image_url} alt="" className="aspect-video w-full rounded-lg object-cover" />
                <div className="flex gap-2">
                  <button type="button" className="btn btn-sm flex-1" onClick={() => setPicker("featured")}>Replace</button>
                  <button type="button" className="btn-danger btn-sm" onClick={() => set("image_url", "")}><Trash2 className="h-4 w-4" /> Remove</button>
                </div>
                <input value={form.image_alt ?? ""} onChange={(e) => set("image_alt", e.target.value)} placeholder="Describe the image (alt text)" aria-label="Image alt text" className="input" maxLength={300} />
                <input value={form.image_caption ?? ""} onChange={(e) => set("image_caption", e.target.value)} placeholder="Caption / photo credit" aria-label="Image caption" className="input" maxLength={400} />
              </div>
            ) : (
              <button type="button" onClick={() => setPicker("featured")} className="flex aspect-video w-full flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-line text-sm text-muted hover:border-ink/40 hover:text-ink">
                <ImagePlus className="h-6 w-6" /> Choose or upload image
              </button>
            )}
          </div>

          {/* flags */}
          <div className="card p-5">
            <h2 className="mb-2 font-bold">Placement</h2>
            {perms.flags ? (
              <>
                <Toggle label="Breaking news" hint="Shown in the red ticker" checked={form.is_breaking} onChange={(v) => set("is_breaking", v)} />
                <Toggle label="Featured (homepage lead)" checked={form.is_featured} onChange={(v) => set("is_featured", v)} />
                <Toggle label="Editor's pick" checked={form.is_editors_pick} onChange={(v) => set("is_editors_pick", v)} />
                <Toggle label="Exclusive" checked={form.is_exclusive} onChange={(v) => set("is_exclusive", v)} />
              </>
            ) : (
              <p className="mb-2 text-xs text-muted">Editors decide homepage placement.</p>
            )}
            <Toggle label="Allow reader comments" hint="Comments are moderated before they appear" checked={form.allow_comments} onChange={(v) => set("allow_comments", v)} />
          </div>

          {/* revisions */}
          {revisions.length > 0 && id && (
            <div className="card p-5">
              <h2 className="mb-3 flex items-center gap-2 font-bold"><History className="h-4 w-4" /> Earlier versions</h2>
              <ul className="space-y-2.5 text-sm">
                {revisions.map((r) => (
                  <RevisionItem key={r.id} r={r} newsId={id} />
                ))}
              </ul>
              <p className="hint mt-2">A version is kept automatically when the text changes (at most one per editor every 10 minutes).</p>
            </div>
          )}
        </aside>
      </div>

      <MediaPicker
        open={picker !== null}
        onClose={() => setPicker(null)}
        title={picker === "gallery" ? "Add gallery photo" : "Featured image"}
        onSelect={(m) => {
          if (picker === "gallery") set("gallery", [...form.gallery, { url: m.url, caption: m.caption ?? "", alt: m.alt_text ?? "" }]);
          else {
            setForm((f) => ({ ...f, image_url: m.url, image_alt: f.image_alt || m.alt_text || "", image_caption: f.image_caption || m.caption || "" }));
            dirty.current = true;
            version.current++;
          }
        }}
      />

      {/* ───── phone / tablet action bar: Save and Publish always one tap away ───── */}
      <div className="editor-action-bar fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 px-3 pb-[calc(env(safe-area-inset-bottom)+0.6rem)] pt-2 shadow-[0_-4px_16px_rgb(15_27_45/0.06)] backdrop-blur lg:left-64 xl:hidden">
        <div className="mx-auto max-w-3xl">
          <div className="mb-1.5 min-h-5 truncate text-xs" aria-live="polite">
            {conflict ? (
              <span className="font-semibold text-red-700">Someone else saved this article. Reload before saving.</span>
            ) : result?.message ? (
              <span className={result.ok ? "text-emerald-700" : "font-semibold text-red-700"}>{result.message}</span>
            ) : missingForPublish.length > 0 && (perms.publish || !lockedForWriter) ? (
              <span className="text-muted">
                Add before publishing:{" "}
                {missingForPublish.map((m, i) => (
                  <span key={m}>
                    {i > 0 && ", "}
                    <button type="button" className="font-semibold text-brand underline underline-offset-2" onClick={() => goTo(m)}>{m}</button>
                  </span>
                ))}
              </span>
            ) : (
              <span className="text-muted">
                <span className={`badge mr-1.5 ${STATUS_STYLE[status]}`}>{STATUS_LABEL[status]}</span>
                {autosavedAt ? `Autosaved ${autosavedAt} · ` : ""}{stats.words.toLocaleString("en-IN")} words
              </span>
            )}
          </div>
          <div className="flex gap-2">
            {onSite && perms.publish ? (
              <button type="button" className="btn flex-1" onClick={() => document.getElementById("publish-box")?.scrollIntoView({ behavior: "smooth", block: "start" })}>
                More options
              </button>
            ) : (
              <button
                type="button"
                className="btn flex-1"
                disabled={saving || conflict || (!perms.publish && lockedForWriter) || !form.title.trim()}
                onClick={() => save(perms.publish && status === "approved" ? "approved" : "draft")}
              >
                {perms.publish && status === "approved" ? "Save" : "Save draft"}
              </button>
            )}
            <button type="button" className="btn-brand flex-[1.4]" disabled={primary.disabled} onClick={primary.run}>
              {saving ? <Spinner /> : null}
              {primary.label}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─────────── pieces ───────────

function TagInput({ tags, onChange }: { tags: string[]; onChange: (t: string[]) => void }) {
  const [draft, setDraft] = useState("");
  const add = (raw: string) => {
    const parts = raw.split(/[,،]/).map((t) => t.trim()).filter(Boolean);
    if (!parts.length) return;
    const next = [...tags];
    for (const p of parts) if (!next.some((t) => t.toLowerCase() === p.toLowerCase()) && next.length < 20) next.push(p.slice(0, 60));
    onChange(next);
    setDraft("");
  };
  return (
    <div>
      <label htmlFor="tags" className="label">Tags</label>
      <div className="input flex min-h-[42px] flex-wrap items-center gap-1.5 py-1.5">
        {tags.map((t) => (
          <span key={t} className="inline-flex items-center gap-1 rounded-full bg-surface px-2 py-0.5 text-xs font-medium">
            {t}
            <button type="button" aria-label={`Remove tag ${t}`} onClick={() => onChange(tags.filter((x) => x !== t))} className="text-muted hover:text-ink"><X className="h-3 w-3" /></button>
          </span>
        ))}
        <input
          id="tags"
          value={draft}
          onChange={(e) => (e.target.value.includes(",") ? add(e.target.value) : setDraft(e.target.value))}
          onKeyDown={(e) => {
            if (e.key === "Enter") { e.preventDefault(); add(draft); }
            if (e.key === "Backspace" && !draft && tags.length) onChange(tags.slice(0, -1));
          }}
          onBlur={() => add(draft)}
          placeholder={tags.length ? "" : "Type and press Enter"}
          className="min-w-[100px] flex-1 bg-transparent text-sm outline-none"
        />
      </div>
    </div>
  );
}

function RevisionItem({ r, newsId }: { r: Revision; newsId: number }) {
  const [busy, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; message: string } | null>(null);
  return (
    <li className="border-b border-line pb-2.5 last:border-0">
      <div className="line-clamp-1 font-medium">{r.title}</div>
      <div className="flex items-center justify-between gap-2 text-xs text-muted">
        <span>{fmtNepal(r.created_at)}{r.editor ? ` · ${r.editor}` : ""}</span>
        <ConfirmButton
          className="btn-ghost btn-sm"
          question="Replace the current text?"
          confirmLabel="Restore"
          disabled={busy}
          onConfirm={() =>
            start(async () => {
              const res = await restoreRevision(newsId, r.id);
              setMsg(res);
              if (res.ok) window.location.reload();
            })
          }
        >
          {busy ? <Spinner /> : "Restore"}
        </ConfirmButton>
      </div>
      {msg && !msg.ok && <p className="text-xs text-red-700">{msg.message}</p>}
    </li>
  );
}

function FacebookPanel(p: {
  pub: FbPublication;
  articleId: number | null;
  connected: boolean;
  hasImage: boolean;
  share: boolean;
  setShare: (v: boolean) => void;
  when: "now" | "with_article" | "later";
  setWhen: (v: "now" | "with_article" | "later") => void;
  later: string;
  setLater: (v: string) => void;
  type: "link" | "photo";
  setType: (v: "link" | "photo") => void;
  caption: string;
  setCaption: (v: string) => void;
  resetCaption: () => void;
  captionTouched: boolean;
  scheduled: boolean;
  canPublish: boolean;
  onResult: (r: { ok: boolean; message: string }) => void;
}) {
  const [busy, start] = useTransition();
  const { pub } = p;

  if (pub?.status === "published") {
    return (
      <p className="flex items-start gap-2 text-sm text-emerald-800">
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
        <span>Shared to the Facebook Page.{pub.fb_post_url && <> <a href={pub.fb_post_url} target="_blank" rel="noopener noreferrer" className="font-semibold underline">Open post ↗</a></>} It will not be posted again.</span>
      </p>
    );
  }
  if (pub?.status === "publishing") return <p className="flex items-center gap-2 text-sm text-sky-800"><Spinner /> Posting to Facebook…</p>;
  if (pub && (pub.status === "pending" || pub.status === "failed") && p.articleId) {
    const id = p.articleId;
    return (
      <div className="space-y-2 text-sm">
        {pub.status === "pending" ? (
          <p className="text-amber-800">Queued{pub.share_after ? ` for ${fmtNepal(pub.share_after)}` : ""}. It is posted automatically when due.</p>
        ) : (
          <div className="rounded-lg bg-red-50 p-3 text-red-800">
            <strong>Facebook share failed</strong> (attempt {pub.attempts}). The article itself is fine.
            {pub.last_error && <p className="mt-1 text-xs">{pub.last_error}</p>}
          </div>
        )}
        <div className="flex gap-2">
          {pub.status === "failed" && (
            <button type="button" className="btn btn-sm" disabled={busy} onClick={() => start(async () => p.onResult(await retryFacebook(id)))}>
              {busy ? <Spinner /> : null} Retry now
            </button>
          )}
          <button type="button" className="btn-ghost btn-sm" disabled={busy} onClick={() => start(async () => p.onResult(await cancelFacebookShare(id)))}>Cancel share</button>
        </div>
      </div>
    );
  }
  if (!p.connected) {
    return <p className="text-sm text-muted">No Facebook Page is connected. An administrator can connect one in Settings → Social media.</p>;
  }
  if (!p.canPublish) {
    return <p className="text-sm text-muted">Facebook sharing happens when an editor publishes the article.</p>;
  }

  return (
    <div className="space-y-3">
      <Toggle label="Share to the Facebook Page" hint="Happens when you publish or schedule. A Facebook problem never stops the website publish." checked={p.share} onChange={p.setShare} />
      {p.share && (
        <>
          <fieldset className="space-y-1.5 text-sm">
            <legend className="label">When</legend>
            {[
              ["with_article", p.scheduled ? "When the article goes live" : "Immediately on publish"],
              ["later", "At a later time"],
            ].map(([v, label]) => (
              <label key={v} className="flex items-center gap-2">
                <input type="radio" name="fbwhen" checked={p.when === v || (v === "with_article" && p.when === "now")} onChange={() => p.setWhen(v as "with_article" | "later")} />
                {label}
              </label>
            ))}
            {p.when === "later" && <input type="datetime-local" value={p.later} onChange={(e) => p.setLater(e.target.value)} className="input" aria-label="Facebook share time (Nepal time)" />}
          </fieldset>
          <fieldset className="space-y-1.5 text-sm">
            <legend className="label">Post as</legend>
            <label className="flex items-center gap-2"><input type="radio" name="fbtype" checked={p.type === "link"} onChange={() => p.setType("link")} /> Link with preview card</label>
            <label className={`flex items-center gap-2 ${p.hasImage ? "" : "opacity-50"}`}>
              <input type="radio" name="fbtype" disabled={!p.hasImage} checked={p.type === "photo"} onChange={() => p.setType("photo")} /> Photo post (featured image)
            </label>
            {!p.hasImage && p.type === "photo" && <p className="text-xs text-red-700">Add a featured image first.</p>}
          </fieldset>
          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="fbcaption" className="label">Caption</label>
              {p.captionTouched && <button type="button" className="text-xs text-muted underline" onClick={p.resetCaption}>Reset</button>}
            </div>
            <textarea id="fbcaption" rows={7} value={p.caption} onChange={(e) => p.setCaption(e.target.value)} className="input text-sm" maxLength={5000} />
            <p className="hint">The article link is included automatically. {p.caption.length} characters.</p>
          </div>
        </>
      )}
    </div>
  );
}
