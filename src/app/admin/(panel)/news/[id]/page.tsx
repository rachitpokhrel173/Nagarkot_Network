import { notFound } from "next/navigation";
import { Suspense } from "react";
import { articleHtml } from "@/lib/content";
import { NewsEditor, type EditorArticle, type FbPublication, type Revision } from "@/components/admin/NewsEditor";
import { editorContext } from "../editor-data";

export const metadata = { title: "Edit article" };

export default function EditArticlePage({ params }: PageProps<"/admin/news/[id]">) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading editor…</p>}>
      {params.then(({ id }) => <EditArticle id={id} />)}
    </Suspense>
  );
}

async function EditArticle({ id: raw }: { id: string }) {
  const id = Number(raw);
  if (!Number.isSafeInteger(id) || id <= 0) notFound();
  const ctx = await editorContext();
  const db = ctx.supabase;
  const { data: n } = await db.from("news").select("*").eq("id", id).maybeSingle();
  if (!n) notFound(); // not there, or this person can't see it (RLS)

  const [{ data: tags }, { data: revs }, { data: pub }] = await Promise.all([
    db.from("news_tags").select("tag:tags(name)").eq("news_id", id),
    db.from("news_revisions").select("id,title,created_at,editor:profiles(full_name)").eq("news_id", id).order("created_at", { ascending: false }).limit(15),
    db.from("facebook_publications").select("status,fb_post_url,last_error,share_after,attempts,post_type,message").eq("news_id", id).maybeSingle(),
  ]);

  const one = <T,>(v: T | T[] | null | undefined): T | null => (Array.isArray(v) ? (v[0] ?? null) : (v ?? null));
  const article: EditorArticle = {
    id: n.id,
    slug: n.slug ?? String(n.id),
    title: n.title ?? "",
    title_en: n.title_en,
    excerpt: n.excerpt,
    content: articleHtml({ content: n.content ?? "", content_format: n.content_format === "html" ? "html" : "text" }),
    category_id: n.category_id,
    tags: (tags ?? []).map((t) => one(t.tag as { name: string } | { name: string }[] | null)?.name).filter((x): x is string => Boolean(x)),
    author_id: n.author_id,
    author_name: n.author_name,
    image_url: n.image_url,
    image_caption: n.image_caption,
    image_alt: n.image_alt,
    gallery: Array.isArray(n.gallery) ? n.gallery : [],
    video_url: n.video_url,
    seo_title: n.seo_title,
    seo_description: n.seo_description,
    seo_keywords: n.seo_keywords,
    status: n.status,
    published_at: n.published_at,
    updated_at: n.updated_at,
    is_featured: Boolean(n.is_featured),
    is_breaking: Boolean(n.is_breaking),
    is_editors_pick: Boolean(n.is_editors_pick),
    is_exclusive: Boolean(n.is_exclusive),
    allow_comments: Boolean(n.allow_comments),
    created_by: n.created_by,
  };
  const revisions: Revision[] = (revs ?? []).map((r) => ({
    id: r.id,
    title: r.title,
    created_at: r.created_at,
    editor: one(r.editor as { full_name: string } | { full_name: string }[] | null)?.full_name ?? null,
  }));

  return (
    <NewsEditor
      key={n.id}
      article={article}
      categories={ctx.categories}
      authors={ctx.authors}
      me={ctx.me}
      perms={ctx.perms}
      fbSettings={ctx.fbSettings}
      fbConnected={ctx.fbConnected}
      fbPublication={(pub as FbPublication) ?? null}
      revisions={revisions}
    />
  );
}
