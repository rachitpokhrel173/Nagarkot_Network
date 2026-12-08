import type { Metadata } from "next";
import Link from "next/link";
import { SITE, SITE_URL } from "@/lib/env";
import { ContactCard, StaticPage } from "@/components/site/StaticPage";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "The terms that apply when you use nagarkotnetwork.com, our newsletter and our Facebook integration.",
  alternates: { canonical: `${SITE_URL}/terms` },
};

const TOC = [
  ["service", "The Service"], ["content", "Our content"], ["use", "Acceptable use"], ["tips", "Tips & submissions"], ["comments", "Comments"],
  ["newsletter", "Newsletter"], ["facebook", "Facebook"], ["accuracy", "Accuracy & corrections"], ["ads", "Advertisements"],
  ["other", "Other websites"], ["disclaimers", "Disclaimers"], ["law", "Governing law"], ["changes", "Changes"], ["contact", "Contact"],
].map(([id, label]) => ({ id, label }));

export default function Terms() {
  return (
    <StaticPage
      lang="en"
      kicker="Legal"
      title="Terms of Service"
      updated="Last updated: 8 December 2026"
      toc={TOC}
      intro={<>These Terms of Service (&ldquo;Terms&rdquo;) apply when you use <strong>nagarkotnetwork.com</strong>, our newsletter and our Facebook integration (together, the &ldquo;Service&rdquo;), provided by Nagarkot Network (&ldquo;we&rdquo;, &ldquo;us&rdquo;). By using the Service, you agree to these Terms.</>}
    >
      <h2 id="service">1. The Service</h2>
      <p>Nagarkot Network (<span lang="ne">नगरकोट नेटवर्क</span>) is a news organisation in Nepal, registered with the Department of Information (<span lang="ne">४०४३-२०७९/८०</span>) and the Press Council Nepal (<span lang="ne">४१६३-२०८०/८१</span>). The Service lets you read our news free of charge, comment on articles where comments are open, contact us, subscribe to our newsletter and see posts from our Facebook Page.</p>
      <p>You don&apos;t need an account to read the news. Staff accounts are for authorised Nagarkot Network staff only; any attempt to access them without permission is prohibited.</p>
      <p>We may change, suspend or stop any part of the Service at any time.</p>

      <h2 id="content">2. Our Content</h2>
      <p>The articles, photographs, videos, graphics, logos and the name &ldquo;Nagarkot Network&rdquo; on the Service belong to Nagarkot Network or to the people who licensed them to us, and are protected by copyright and other laws.</p>
      <p>You are welcome to:</p>
      <ul>
        <li>read our content for your personal, non-commercial use;</li>
        <li>share links to our articles, including on social media;</li>
        <li>quote short extracts, as long as you credit Nagarkot Network and link to the original article.</li>
      </ul>
      <p>You may not republish, reproduce, sell or distribute whole articles, photographs or videos, or remove credits or watermarks, without our written permission. To ask for permission, email <a href={`mailto:${SITE.email}`}>{SITE.email}</a>.</p>

      <h2 id="use">3. Acceptable Use</h2>
      <p>When using the Service, you agree not to:</p>
      <ul>
        <li>break any law of Nepal or any other law that applies to you;</li>
        <li>try to access accounts, systems or data that you are not authorised to access;</li>
        <li>interfere with the Service, for example by sending malware, spam or overloading our servers;</li>
        <li>use automated tools to copy large amounts of our content;</li>
        <li>sign up other people to our newsletter without their permission;</li>
        <li>impersonate Nagarkot Network or its staff, or falsely claim to represent us.</li>
      </ul>

      <h2 id="tips">4. News Tips and Submissions</h2>
      <p>If you send us a news tip, photo, video or other material, you confirm that you have the right to share it. Unless we agree otherwise in writing, you allow Nagarkot Network to use, edit and publish it, with credit where appropriate, without payment. Our editors decide independently what to publish.</p>
      <p>Please do not send material that is unlawful, defamatory, or that invades someone else&apos;s privacy.</p>

      <h2 id="comments">5. Comments</h2>
      <p>Where comments are open, every comment is reviewed by an editor before it appears. We may refuse, edit for length, or remove any comment, in particular comments that are abusive, hateful, defamatory, misleading, off-topic, commercial or that share someone&apos;s personal information. You are responsible for what you write. The name you enter is shown with your comment.</p>

      <h2 id="newsletter">6. Newsletter</h2>
      <p>If you subscribe, we may send news updates to the email address you provide. You can unsubscribe at any time using the link in any newsletter or by emailing us. We handle your email address as described in our <Link href="/privacy-policy">Privacy Policy</Link>.</p>

      <h2 id="facebook">7. Facebook Integration</h2>
      <p>Parts of the Service use Facebook (Meta) features, such as publishing our articles to our own Facebook Page, displaying posts from our Page and, for our staff, Facebook Login. Your use of Facebook is also governed by Meta&apos;s own terms and policies. We receive only the information you or Facebook permit, as described in our <Link href="/privacy-policy">Privacy Policy</Link>. You can remove our app in your Facebook settings at any time and request deletion of your data using our <Link href="/data-deletion">Data Deletion Instructions</Link>.</p>
      <p>Nagarkot Network is not affiliated with, endorsed by or sponsored by Meta.</p>

      <h2 id="accuracy">8. Accuracy and Corrections</h2>
      <p>We work to report accurately and fairly, in line with the journalistic code of conduct in Nepal and our <Link href="/editorial-policy">Editorial Policy</Link>. News develops quickly, however, and an article reflects the information available when it was published.</p>
      <p>If you believe something we published is inaccurate, email <a href={`mailto:${SITE.email}`}>{SITE.email}</a> with the article link and the details. We review every request and publish corrections where they are warranted. Our content is for general information and is not professional legal, medical or financial advice.</p>

      <h2 id="ads">9. Advertisements</h2>
      <p>Advertisements on the Service are clearly labelled. Advertisers are responsible for their own advertisements and products; showing an advertisement is not an endorsement by our newsroom, and advertisers have no influence over our editorial decisions.</p>

      <h2 id="other">10. Other Websites</h2>
      <p>The Service links to other websites and services, such as Facebook, WhatsApp and YouTube. We do not control them and are not responsible for their content or practices. Their own terms and privacy policies apply.</p>

      <h2 id="disclaimers">11. Disclaimers and Limitation of Liability</h2>
      <p>The Service is provided free of charge, &ldquo;as is&rdquo; and &ldquo;as available&rdquo;. We do not guarantee that it will always be available, uninterrupted or free of errors.</p>
      <p>To the extent permitted by law, Nagarkot Network is not liable for any indirect or consequential loss arising from your use of, or inability to use, the Service. Nothing in these Terms limits any liability that cannot be limited under the laws of Nepal.</p>

      <h2 id="law">12. Governing Law</h2>
      <p>These Terms are governed by the laws of Nepal. Any dispute about them or about the Service is subject to the jurisdiction of the competent courts of Nepal. We encourage you to contact us first, as most concerns can be resolved quickly by email.</p>

      <h2 id="changes">13. Changes to These Terms</h2>
      <p>We may update these Terms from time to time. The new version will be posted on this page with a new date. If you keep using the Service after a change, you accept the updated Terms.</p>

      <h2 id="contact">14. Contact Us</h2>
      <ContactCard />
      <p>See also: <Link href="/privacy-policy">Privacy Policy</Link> · <Link href="/data-deletion">Data Deletion Instructions</Link></p>
    </StaticPage>
  );
}
