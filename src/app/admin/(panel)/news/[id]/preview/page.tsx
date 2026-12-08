import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireStaff } from "@/lib/auth";
import { articleHtml } from "@/lib/content";
import { bsDate, readingMinutes, videoEmbedUrl } from "@/lib/format";
import { STATUS_LABEL, type NewsStatus } from "@/lib/roles";

export const metadata = { title: "Preview" };

export default function PreviewPage({ params }: PageProps<"/admin/news/[id]/preview">) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading preview…</p>}>
      {params.then(({ id }) => <Preview id={Number(id)} />)}
    </Suspense>
  );
}

/** The last saved version, laid out like the public article (visible to staff only). */
async function Preview({ id }: { id: number }) {
  if (!Number.isSafeInteger(id) || id <= 0) notFound();
  const { supabase } = await requireStaff();
  const { data: n } = await supabase.from("news").select("*, category:categories(name)").eq("id", id).maybeSingle();
  if (!n) notFound();
  const html = articleHtml({ content: n.content ?? "", content_format: n.content_format === "html" ? "html" : "text" });
  const video = videoEmbedUrl(n.video_url);
  const cat = Array.isArray(n.category) ? n.category[0] : n.category;
  const gallery = (Array.isArray(n.gallery) ? n.gallery : []) as { url: string; caption?: string; alt?: string }[];

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
        <span><strong>Preview</strong> of the last saved version · status: {STATUS_LABEL[n.status as NewsStatus] ?? n.status}. Not visible to the public unless published.</span>
        <Link href={`/admin/news/${id}`} className="btn btn-sm">← Back to editor</Link>
      </div>
      <article className="mx-auto max-w-3xl rounded-xl bg-white p-6 sm:p-10">
        {cat?.name && <span className="text-sm font-bold text-brand">{cat.name}</span>}
        <h1 className="headline mt-2 text-3xl leading-tight sm:text-4xl">{n.title}</h1>
        {n.excerpt && <p className="mt-3 text-lg leading-relaxed text-ink-2">{n.excerpt}</p>}
        <p className="mt-4 border-y border-line py-3 text-sm text-muted">
          {n.author_name ?? "नगरकोट नेटवर्क"} · {n.published_at ? bsDate(n.published_at, { time: true }) : "Not published"} · {readingMinutes(html)} min read
        </p>
        {n.image_url && (
          <figure className="mt-6">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={n.image_url} alt={n.image_alt ?? ""} className="w-full rounded-lg" />
            {n.image_caption && <figcaption className="mt-2 text-sm text-muted">{n.image_caption}</figcaption>}
          </figure>
        )}
        <div className="article-body mt-6" dangerouslySetInnerHTML={{ __html: html }} />
        {video && (
          <div className="mt-6 aspect-video overflow-hidden rounded-lg">
            <iframe src={video} title="Video" className="h-full w-full" allowFullScreen />
          </div>
        )}
        {gallery.length > 0 && (
          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            {gallery.map((g, i) => (
              <figure key={i}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={g.url} alt={g.alt ?? ""} className="aspect-[4/3] w-full rounded-lg object-cover" />
                {g.caption && <figcaption className="mt-1 text-sm text-muted">{g.caption}</figcaption>}
              </figure>
            ))}
          </div>
        )}
      </article>
    </div>
  );
}
