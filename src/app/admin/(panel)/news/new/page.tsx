import { Suspense } from "react";
import { pagePermission } from "@/lib/auth";
import { NewsEditor } from "@/components/admin/NewsEditor";
import { editorContext } from "../editor-data";

export const metadata = { title: "Write news" };

export default function NewArticlePage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading editor…</p>}>
      <NewArticle />
    </Suspense>
  );
}

async function NewArticle() {
  await pagePermission("news.create");
  const ctx = await editorContext();
  return (
    <NewsEditor
      article={null}
      categories={ctx.categories}
      authors={ctx.authors}
      me={ctx.me}
      perms={ctx.perms}
      fbSettings={ctx.fbSettings}
      fbConnected={ctx.fbConnected}
      fbPublication={null}
      revisions={[]}
    />
  );
}
