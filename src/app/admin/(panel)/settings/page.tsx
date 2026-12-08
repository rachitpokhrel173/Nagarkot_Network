import Link from "next/link";
import { Suspense } from "react";
import { Share2 } from "lucide-react";
import { pagePermission } from "@/lib/auth";
import { can } from "@/lib/roles";
import { getFacebookSettings } from "@/lib/facebook/publish";
import { isEmailConfigured } from "@/lib/email";
import { isServiceRoleConfigured, metaConfigProblems, serverEnv } from "@/lib/server-env";
import { SITE_URL } from "@/lib/env";
import { Card, PageHeader } from "@/components/admin/parts";
import { FacebookDefaultsForm } from "@/components/admin/SettingsForms";

export const metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
      <Settings />
    </Suspense>
  );
}

async function Settings() {
  const { staff } = await pagePermission("settings.manage");
  const fb = await getFacebookSettings();
  const checks: [string, boolean, string][] = [
    ["Public site address (NEXT_PUBLIC_SITE_URL)", /^https:\/\//.test(SITE_URL) && !/localhost/.test(SITE_URL), SITE_URL],
    ["Server key (SUPABASE_SERVICE_ROLE_KEY)", isServiceRoleConfigured(), "Needed for Facebook, user creation, contact form, comments"],
    ["Token encryption key (TOKEN_ENCRYPTION_KEY)", Boolean(serverEnv.tokenKey), "Encrypts the Facebook Page token"],
    ["Scheduler secret (CRON_SECRET)", Boolean(serverEnv.cronSecret), "Protects /api/cron, which publishes scheduled articles and Facebook posts"],
    ["Facebook app (META_*)", metaConfigProblems().length === 0, metaConfigProblems().join(" ") || "Configured"],
    ["Newsletter email (RESEND_API_KEY, NEWSLETTER_FROM)", isEmailConfigured(), "Optional: without it, newsletter sending is disabled"],
  ];
  return (
    <div className="space-y-6">
      <PageHeader title="Settings" />
      <div className="grid gap-6 xl:grid-cols-2">
        <Card title="Server configuration" padded={false}>
          <ul className="divide-y divide-line text-sm">
            {checks.map(([label, ok, note]) => (
              <li key={label} className="flex items-start gap-3 px-5 py-3">
                <span className={`mt-0.5 badge ${ok ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>{ok ? "OK" : "Missing"}</span>
                <span><span className="font-medium">{label}</span><span className="block text-xs text-muted">{note}</span></span>
              </li>
            ))}
          </ul>
          <p className="border-t border-line px-5 py-3 text-xs text-muted">Values are set in the hosting provider&apos;s environment variables and are never shown here. See README → Environment.</p>
        </Card>
        <div className="space-y-6">
          {can(staff.role, "integrations.manage") && (
            <Card title="Social media">
              <p className="mb-3 text-sm text-muted">Connect the Nagarkot Network Facebook Page so articles can be shared automatically.</p>
              <Link href="/admin/settings/social-media" className="btn"><Share2 className="h-4 w-4" /> Facebook Page connection</Link>
            </Card>
          )}
          <Card title="Facebook post defaults">
            <FacebookDefaultsForm initial={fb} />
          </Card>
        </div>
      </div>
    </div>
  );
}
