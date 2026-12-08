import { Suspense } from "react";
import { requireStaff } from "@/lib/auth";
import { ROLE_LABEL } from "@/lib/roles";
import { Card, PageHeader } from "@/components/admin/parts";
import { PasswordForm, ProfileForm, type ProfileData } from "@/components/admin/ProfileForms";

export const metadata = { title: "My profile" };

export default function ProfilePage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
      <Profile />
    </Suspense>
  );
}

async function Profile() {
  const { supabase, staff } = await requireStaff({ allowPasswordChange: true });
  const { data } = await supabase.from("profiles").select("full_name,slug,designation,bio,avatar_url,facebook_url,twitter_url,website_url,show_on_team").eq("id", staff.id).single();
  return (
    <div className="space-y-6">
      <PageHeader title="My profile" description={`${staff.email} · ${ROLE_LABEL[staff.role]}`} />
      {staff.mustChangePassword && (
        <div role="alert" className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <strong>Welcome! Choose your own password first.</strong> Your account was created with a temporary password. The rest of the newsroom opens as soon as you change it below.
        </div>
      )}
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Card title="Public author profile">
          <ProfileForm initial={data as ProfileData} />
        </Card>
        <Card title="Change password" className="h-fit">
          <div id="password"><PasswordForm /></div>
        </Card>
      </div>
    </div>
  );
}
