import Link from "next/link";
import { Suspense } from "react";
import { AlertTriangle, CheckCircle2, Info } from "lucide-react";
import { pagePermission } from "@/lib/auth";
import { adminClient } from "@/lib/supabase/admin";
import { decryptSecret } from "@/lib/crypto";
import { canPublishTo, REQUIRED_SCOPES, type ManagedPage } from "@/lib/facebook/oauth";
import { getConnectionInfo } from "@/lib/facebook/connection";
import { isServiceRoleConfigured, metaConfigProblems, serverEnv } from "@/lib/server-env";
import { SITE_URL } from "@/lib/env";
import { Card, PageHeader, fmtDate } from "@/components/admin/parts";
import { ConnectionActions, PagePicker } from "@/components/admin/FacebookConnection";

export const metadata = { title: "Social media" };

const FB_MESSAGES: Record<string, string> = {
  state: "The sign-in could not be verified (it expired or was opened in another browser). Please try again.",
  denied: "Facebook access was not granted. Nothing was changed.",
  error: "Facebook returned an error.",
  nopages: "Facebook returned no Pages. Make sure you chose the Nagarkot Network Page in the Facebook dialog and that you are an admin of it (or have full control in Business settings).",
  config: "The Facebook app is not fully configured on the server yet (see below).",
  forbidden: "Only a super admin can connect or change the Facebook Page.",
};

export default function SocialMediaPage({ searchParams }: PageProps<"/admin/settings/social-media">) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
      {searchParams.then((sp) => (
        <SocialMedia fb={typeof sp.fb === "string" ? sp.fb : ""} msg={typeof sp.msg === "string" ? sp.msg.slice(0, 200) : ""} pending={typeof sp.pending === "string" ? sp.pending : ""} />
      ))}
    </Suspense>
  );
}

async function SocialMedia({ fb, msg, pending }: { fb: string; msg: string; pending: string }) {
  const { staff } = await pagePermission("integrations.manage");
  const problems = metaConfigProblems();
  const serviceOk = isServiceRoleConfigured();
  const conn = serviceOk ? await getConnectionInfo().catch(() => null) : null;

  let connectedBy: string | null = null;
  let pages: (Omit<ManagedPage, "token"> & { canPost: boolean })[] | null = null;
  if (serviceOk) {
    const db = adminClient();
    if (conn) {
      const { data } = await db.from("facebook_connections").select("connected_by, profile:profiles(full_name)").eq("id", conn.id).maybeSingle();
      const p = (Array.isArray(data?.profile) ? data?.profile[0] : data?.profile) as { full_name: string } | null | undefined;
      connectedBy = p?.full_name ?? null;
    }
    if (/^[0-9a-f-]{36}$/.test(pending)) {
      const { data } = await db.from("facebook_oauth_pending").select("pages_encrypted,expires_at").eq("id", pending).eq("user_id", staff.id).maybeSingle();
      if (data && new Date(data.expires_at) > new Date()) {
        try {
          // Tokens are dropped here: only names and ids go to the browser.
          pages = (JSON.parse(decryptSecret(data.pages_encrypted)) as ManagedPage[]).map((p) => ({ id: p.id, name: p.name, picture: p.picture, tasks: p.tasks, canPost: canPublishTo(p) }));
        } catch {
          pages = null;
        }
      }
    }
  }
  const missingScopes = conn ? REQUIRED_SCOPES.filter((s) => conn.granted_scopes.length > 0 && !conn.granted_scopes.includes(s)) : [];

  return (
    <div className="space-y-6">
      <PageHeader title="Social media" description={<><Link href="/admin/settings" className="underline">Settings</Link> → Facebook Page connection</>} />

      {fb && (
        <p role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> <span>{FB_MESSAGES[fb] ?? "Something went wrong."} {msg && <span className="block text-xs">{msg}</span>}</span>
        </p>
      )}

      {pages && <PagePicker pendingId={pending} pages={pages} />}
      {pending && !pages && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">That connection attempt has expired. Click “Connect” again.</p>}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Card title="Facebook Page">
          {!serviceOk ? (
            <p className="text-sm text-muted">Set SUPABASE_SERVICE_ROLE_KEY and TOKEN_ENCRYPTION_KEY on the server first.</p>
          ) : conn ? (
            <div className="space-y-4">
              <div className="flex items-center gap-4">
                {conn.page_picture_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={conn.page_picture_url} alt="" className="h-14 w-14 rounded-full border border-line" />
                ) : (
                  <span className="grid h-14 w-14 place-items-center rounded-full bg-[#1877f2] text-xl font-bold text-white">f</span>
                )}
                <div>
                  <div className="text-lg font-bold">{conn.page_name}</div>
                  <a href={`https://www.facebook.com/${conn.page_id}`} target="_blank" rel="noopener noreferrer" className="text-xs text-muted underline">facebook.com/{conn.page_id}</a>
                </div>
                <span className={`badge ml-auto ${conn.status === "connected" ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-700"}`}>
                  {conn.status === "connected" ? <><CheckCircle2 className="h-3 w-3" /> Connected</> : "Needs reconnecting"}
                </span>
              </div>
              <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 text-sm">
                <dt className="text-muted">Connected by</dt><dd>{connectedBy ?? "—"}{conn.fb_user_name ? ` (Facebook: ${conn.fb_user_name})` : ""}</dd>
                <dt className="text-muted">Connected on</dt><dd>{fmtDate(conn.connected_at)}</dd>
                <dt className="text-muted">Last checked</dt><dd>{fmtDate(conn.last_checked_at)}</dd>
                <dt className="text-muted">Last post</dt><dd>{fmtDate(conn.last_published_at)}</dd>
                <dt className="text-muted">Permissions</dt><dd className="text-xs">{conn.granted_scopes.length ? conn.granted_scopes.join(", ") : "—"}</dd>
              </dl>
              {conn.last_error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-800">Last error: {conn.last_error}</p>}
              {missingScopes.length > 0 && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Missing permissions: {missingScopes.join(", ")}. Reconnect and allow them.</p>}
              <ConnectionActions connected canConnect={problems.length === 0} />
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-muted">No Page connected. Connecting uses Facebook Login for Business: you sign in on facebook.com, pick the Nagarkot Network Page, and the server stores an encrypted Page token. Your Facebook password is never seen by this site.</p>
              <ConnectionActions connected={false} canConnect={problems.length === 0} />
            </div>
          )}
        </Card>

        <div className="space-y-6">
          <Card title="Server setup">
            {problems.length ? (
              <ul className="list-disc space-y-1 pl-5 text-sm text-red-800">{problems.map((p) => <li key={p}>Missing: {p}</li>)}</ul>
            ) : (
              <p className="flex items-center gap-2 text-sm text-emerald-800"><CheckCircle2 className="h-4 w-4" /> Facebook app settings are present.</p>
            )}
            <p className="mt-3 text-xs text-muted">Graph API version: {serverEnv.meta.graphVersion || "Facebook's default for the app"}</p>
          </Card>
          <Card title="Values for the Meta app dashboard">
            <dl className="space-y-2 text-xs">
              <div><dt className="font-semibold">Valid OAuth Redirect URI</dt><dd className="break-all font-mono">{serverEnv.meta.redirectUri || `${SITE_URL}/api/facebook/callback`}</dd></div>
              <div><dt className="font-semibold">Deauthorize callback URL</dt><dd className="break-all font-mono">{SITE_URL}/api/facebook/deauthorize</dd></div>
              <div><dt className="font-semibold">Data deletion request URL</dt><dd className="break-all font-mono">{SITE_URL}/api/facebook/data-deletion</dd></div>
              <div><dt className="font-semibold">Privacy policy URL</dt><dd className="break-all font-mono">{SITE_URL}/privacy-policy</dd></div>
              <div><dt className="font-semibold">Permissions (in the Login configuration)</dt><dd className="font-mono">{REQUIRED_SCOPES.join(", ")}</dd></div>
            </dl>
          </Card>
          <Card title="Development mode & App Review">
            <div className="flex gap-2 text-sm text-muted">
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
              <p>
                While the Meta app is in <strong>Development mode</strong>, only people with a role on the app (admin, developer, tester) can connect, and posts may be visible only to them. To post publicly for everyone,
                complete <strong>Business Verification</strong> and <strong>App Review</strong> for the permissions above, then switch the app to Live. This site does not work around those restrictions.
              </p>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
