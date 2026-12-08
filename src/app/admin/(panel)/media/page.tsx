import { Suspense } from "react";
import { pagePermission } from "@/lib/auth";
import { can } from "@/lib/roles";
import { PageHeader } from "@/components/admin/parts";
import { MediaLibrary } from "@/components/admin/MediaLibrary";

export const metadata = { title: "Media library" };

export default function MediaPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
      <Media />
    </Suspense>
  );
}

async function Media() {
  const { staff } = await pagePermission("media.upload");
  return (
    <div>
      <PageHeader title="Media library" description="Every image is checked on the server, converted to WebP and stripped of location data. Add alt text so blind readers and Google understand the photo." />
      <MediaLibrary meId={staff.id} canManageAll={can(staff.role, "media.manage_all")} />
    </div>
  );
}
