import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CheckCircle2 } from "lucide-react";
import { SITE, SITE_URL } from "@/lib/env";
import { ContactCard, StaticPage } from "@/components/site/StaticPage";
import { deletionRequestExists } from "@/lib/facebook/deletion";

export const metadata: Metadata = {
  title: "Data Deletion Instructions",
  description: "How to ask Nagarkot Network to delete personal information, including information from Facebook Login.",
  alternates: { canonical: `${SITE_URL}/data-deletion` },
};

const MAILTO = `mailto:${SITE.email}?subject=${encodeURIComponent("Data Deletion Request – Nagarkot Network")}`;

const TOC = [
  ["hold", "Information we may hold"], ["request", "How to request deletion"], ["next", "What happens next"],
  ["facebook", "Disconnect Facebook"], ["retention", "Information retention"], ["contact", "Contact"],
].map(([id, label]) => ({ id, label }));

/** Status shown when Facebook sends a person here after an automatic deletion request (?code=…) */
async function RequestStatus({ code }: { code: string }) {
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(code)) return null;
  const found = await deletionRequestExists(code);
  return (
    <div className={`mb-8 flex gap-3 rounded-md border p-5 ${found ? "border-green-200 bg-green-50" : "border-amber-200 bg-amber-50"}`}>
      <CheckCircle2 className={`mt-0.5 h-5 w-5 shrink-0 ${found ? "text-green-700" : "text-amber-700"}`} aria-hidden />
      <div>
        <p className="font-bold">{found ? "Your deletion request has been processed" : "We could not find this request"}</p>
        <p className="text-sm">
          Confirmation code: <code className="font-mono">{code}</code>.{" "}
          {found
            ? "The Facebook data and access we held for your Facebook account have been removed. If you want any other information deleted, email us using the steps below."
            : "Please email us with this code and we will look into it."}
        </p>
      </div>
    </div>
  );
}

export default function DataDeletion({ searchParams }: PageProps<"/data-deletion">) {
  return (
    <StaticPage
      lang="en"
      kicker="Privacy & Data"
      title="Data Deletion Instructions"
      updated="Last updated: 8 December 2026"
      toc={TOC}
      intro={<>Nagarkot Network respects the privacy of its readers and users. This page explains how you can ask us to delete personal information associated with your use of the Nagarkot Network website (<strong>nagarkotnetwork.com</strong>) and with our Facebook integration, including Facebook Login where it is used.</>}
    >
      <Suspense fallback={null}>
        {searchParams.then((sp) => (typeof sp.code === "string" ? <RequestStatus code={sp.code} /> : null))}
      </Suspense>

      <h2 id="hold">Information We May Hold</h2>
      <p>The information we hold depends on which features you use. Most readers simply browse our news articles and give us no personal information. Where a feature does involve personal information, it may include:</p>
      <ul>
        <li>Your Facebook user ID (an app-scoped identifier issued by Facebook) and basic profile information you authorise through Facebook Login, such as your name.</li>
        <li>Information associated with a Facebook Page you have authorised us to connect, such as the Page&apos;s name, ID, picture and an encrypted Page access token.</li>
        <li>Account and sign-in information, for staff who have an account on our website.</li>
        <li>Your email address, if you subscribed to our newsletter.</li>
        <li>Your name and comment, if you commented on an article.</li>
        <li>Information you choose to send us, for example through the contact form or by email.</li>
      </ul>
      <p>We do not ask for, and do not store, your Facebook password.</p>

      <h2 id="request">How to Request Data Deletion</h2>
      <p>Send us an email. You don&apos;t need an account to make a request.</p>
      <div className="rounded-md border border-line bg-surface p-5">
        <p><strong>Email to:</strong> <a href={MAILTO}>{SITE.email}</a><br /><strong>Subject:</strong> Data Deletion Request – Nagarkot Network</p>
        <p>Please include:</p>
        <ul>
          <li>Your name.</li>
          <li>Your registered email address, if you have an account with us.</li>
          <li>The email address on your Facebook account, or your Facebook user ID, if you know it.</li>
          <li>A short description of what you would like deleted.</li>
        </ul>
        <p className="mb-0"><a href={MAILTO} className="not-prose inline-block rounded-md bg-brand px-5 py-2.5 font-semibold !text-white !no-underline hover:bg-brand-dark">Email a deletion request</a></p>
      </div>
      <p>If we need more information to confirm that the request comes from you, we will ask by reply email. We only ask for what is reasonably necessary to verify your identity.</p>
      <p><strong>Never send us your Facebook password</strong>, access tokens, login codes or any other security credentials. Nagarkot Network will never ask for them.</p>
      <p>Newsletter subscribers can also remove themselves instantly with the unsubscribe link in any newsletter.</p>

      <h2 id="next">What Happens After a Request?</h2>
      <ol>
        <li><strong>We receive your request</strong> at {SITE.email}.</li>
        <li><strong>We review it and verify your identity.</strong> This protects you: it stops anyone else from deleting your information.</li>
        <li><strong>We find the relevant information</strong> under Nagarkot Network&apos;s control.</li>
        <li><strong>We delete or anonymise it,</strong> so it can no longer be linked to you.</li>
        <li><strong>We confirm by email</strong> once your request has been processed.</li>
      </ol>
      <p>We aim to complete requests within 30 days of verifying your identity. If a request is complex and needs longer, we will tell you. Some information may have to be kept where the law requires it; if so, we will explain this in our reply.</p>

      <h2 id="facebook">Disconnect Facebook Login</h2>
      <p>To stop Nagarkot Network from receiving information from your Facebook account, remove our app from your Facebook settings:</p>
      <ol>
        <li>Log in to Facebook.</li>
        <li>Open <strong>Settings</strong>.</li>
        <li>Go to <strong>Apps and Websites</strong> (or <strong>Business Integrations</strong> for Page connections).</li>
        <li>Find our app.</li>
        <li>Select <strong>Remove</strong>.</li>
      </ol>
      <p>When you remove the app, Facebook notifies us automatically and we delete the Facebook access and information we hold for your account; Facebook then shows you a confirmation code that you can check on this page. Facebook occasionally renames its menus; if you can&apos;t find a step, search Facebook&apos;s settings for &ldquo;Apps and Websites&rdquo;.</p>

      <h2 id="retention">Information Retention</h2>
      <p>We keep personal information only for as long as it is needed for legitimate operational, security and legal purposes. When it is no longer needed, we delete or anonymise it.</p>
      <p>In some cases we may have to keep certain records to meet legal obligations, resolve disputes, or prevent fraud and abuse. Information held in routine backups may take additional time to be removed as those backups are replaced; while it remains there, it is not used for any other purpose.</p>
      <p>News articles published by Nagarkot Network are journalistic content and are not personal account data. Requests concerning published reporting are handled separately by our editorial team — please describe the article in your email.</p>

      <h2 id="contact">Contact Information</h2>
      <ContactCard />
      <p>Related: <Link href="/privacy-policy">Privacy Policy</Link> · <Link href="/terms">Terms of Service</Link> · <Link href="/">Homepage</Link></p>
    </StaticPage>
  );
}
