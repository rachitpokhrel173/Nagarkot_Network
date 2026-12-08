import type { Metadata } from "next";
import Link from "next/link";
import { SITE, SITE_URL } from "@/lib/env";
import { ContactCard, StaticPage } from "@/components/site/StaticPage";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "What personal information Nagarkot Network collects, how we use it, and your choices.",
  alternates: { canonical: `${SITE_URL}/privacy-policy` },
};

const TOC = [
  ["who", "Who we are"], ["collect", "Information we collect"], ["use", "How we use it"], ["facebook", "Facebook integration"],
  ["sharing", "Sharing & service providers"], ["storage", "Cookies & device storage"], ["retention", "Retention"],
  ["security", "Security"], ["rights", "Your rights"], ["children", "Children"], ["changes", "Changes"], ["contact", "Contact"],
].map(([id, label]) => ({ id, label }));

export default function PrivacyPolicy() {
  return (
    <StaticPage
      lang="en"
      kicker="Privacy & Data"
      title="Privacy Policy"
      updated="Last updated: 8 December 2026"
      toc={TOC}
      intro={
        <>
          This Privacy Policy explains what personal information Nagarkot Network collects through <strong>nagarkotnetwork.com</strong> and
          its Facebook integration, how we use it, who we share it with, and the choices you have. We collect as little as we can: most
          readers simply read the news and give us nothing at all.
        </>
      }
    >
      <div className="rounded-md border border-line bg-surface p-5">
        <p className="font-bold">In short</p>
        <ul>
          <li>We do not sell your personal information, and we do not use advertising or analytics trackers or cookies.</li>
          <li>If you subscribe to our newsletter, we keep your email address to send you news. You can unsubscribe at any time.</li>
          <li>You can ask us to access, correct or delete your information by emailing <a href={`mailto:${SITE.email}`}>{SITE.email}</a>.</li>
        </ul>
      </div>

      <h2 id="who">1. Who We Are</h2>
      <p>
        Nagarkot Network (<span lang="ne">नगरकोट नेटवर्क</span>) is a news organisation in Nepal publishing local and national news at nagarkotnetwork.com.
        We are registered with the Department of Information (registration no. <span lang="ne">४०४३-२०७९/८०</span>) and the Press Council Nepal
        (registration no. <span lang="ne">४१६३-२०८०/८१</span>). Nagarkot Network is responsible for the personal information described in this policy.
      </p>

      <h2 id="collect">2. Information We Collect</h2>
      <h3>Information you give us</h3>
      <ul>
        <li><strong>Newsletter sign-up:</strong> your email address, when you subscribe to our newsletter.</li>
        <li><strong>Contact form and messages:</strong> your name, email address, optional phone number, and whatever you write to us — through the contact form, by email, phone or social media (for example news tips, corrections or feedback).</li>
        <li><strong>Comments:</strong> where comments are open on an article, the name you enter and your comment. Comments are published only after an editor approves them.</li>
        <li><strong>Staff accounts:</strong> for our editors and staff who sign in to publish news, their email address, password (handled by our authentication provider and never visible to us) and the public profile they choose to show, such as name, photo, designation and biography.</li>
      </ul>
      <h3>Information from Facebook</h3>
      <p>Where our staff use our Facebook integration, we receive the limited information described in <a href="#facebook">section 4</a>.</p>
      <h3>Information collected automatically</h3>
      <ul>
        <li><strong>Server logs:</strong> like nearly every website, our web host records technical details of each visit, such as your IP address, browser type, the page requested and the time. These logs are used for security and to keep the site running.</li>
        <li><strong>Article view counts:</strong> we count how many times each article is read, as daily totals per article. These counts are not linked to you.</li>
        <li><strong>Search statistics:</strong> we count which search words are used each day, to improve our coverage. We do not store who searched, and we ignore searches that look like email addresses or phone numbers.</li>
        <li><strong>Advertisement counts:</strong> total numbers of times each advertisement was shown and clicked. These totals are not linked to you.</li>
        <li><strong>Spam protection:</strong> when you send a comment or contact message, we store a scrambled code derived from your IP address that changes every day. It is used only to limit how many messages can be sent in a short time and cannot be turned back into your IP address.</li>
      </ul>
      <p>We do not knowingly collect sensitive information, such as information about your health, religion or political opinions, and we ask that you don&apos;t send it to us unless it is necessary for a news tip.</p>

      <h2 id="use">3. How We Use Information</h2>
      <ul>
        <li>To send the newsletter you subscribed to.</li>
        <li>To reply to your messages, follow up on news tips and handle corrections or complaints.</li>
        <li>To moderate and publish reader comments.</li>
        <li>To let our staff sign in and publish news securely, and to show author profiles on articles.</li>
        <li>To share our own articles on our Facebook Page, and to show posts from our Facebook Page on our website.</li>
        <li>To keep the website secure, prevent spam and abuse, and fix problems.</li>
        <li>To meet our legal obligations.</li>
      </ul>
      <p>We use your information only for these purposes, or for purposes you have agreed to. We do not sell it, rent it, or use it for advertising profiles.</p>

      <h2 id="facebook">4. Facebook Integration</h2>
      <p>Nagarkot Network uses a Facebook (Meta) app for two things, both involving only our own Facebook Page:</p>
      <ul>
        <li>
          <strong>Publishing our articles to our Page.</strong> An authorised member of our staff connects our Facebook Page using Facebook Login for Business.
          We then receive that staff member&apos;s app-scoped Facebook user ID and name, the list of Pages they manage (name, ID and profile picture), the
          permissions they granted, and an access token for the Page they select. The Page access token is stored encrypted on our server and is used only
          to publish Nagarkot Network articles to that Page. We do not receive or store anyone&apos;s Facebook password.
        </li>
        <li>
          <strong>Showing our Page&apos;s posts on the website.</strong> Facebook sends us the content of posts made on our Page, such as text, images, post ID,
          link and time.
        </li>
      </ul>
      <p>
        We use Facebook information only for these purposes, in line with Meta&apos;s Platform Terms. A connected Page can be disconnected at any time in our
        admin panel, which deletes the stored token. You can also remove our app in Facebook under <em>Settings → Apps and Websites</em>, and you can ask us
        to delete any information we hold by following our <Link href="/data-deletion">Data Deletion Instructions</Link>.
      </p>

      <h2 id="sharing">5. Sharing and Service Providers</h2>
      <p>We do not sell or trade personal information. We share it only with service providers that help us run the website, and only as much as they need:</p>
      <ul>
        <li><strong>Supabase</strong> stores our database and images, including newsletter emails, messages and comments, and handles staff sign-in.</li>
        <li><strong>Our web hosting provider</strong> serves the website and keeps server logs.</li>
        <li><strong>Meta (Facebook)</strong> provides our Facebook Page integration and Facebook Login.</li>
        <li><strong>Our email provider</strong> delivers the newsletter, if and when we send one; it receives the subscriber&apos;s email address for that purpose.</li>
        <li><strong>Open-Meteo</strong> provides the weather shown at the top of the site. Our server asks for the weather of one fixed location; no information about you is sent.</li>
      </ul>
      <p>Fonts and site code are served from our own website, so loading our pages does not send your details to font or code providers.</p>
      <p>Some of these providers process information on servers outside Nepal. Where that happens, we rely on the provider&apos;s own security and privacy commitments.</p>
      <p>We may also disclose information if the law requires it, for example in response to a valid order from a court or government authority in Nepal, or where it is necessary to protect the rights, safety or property of our readers, our staff or the public.</p>
      <p>Links to other websites, such as Facebook or WhatsApp, and embedded videos (for example from YouTube, which we load in privacy-enhanced mode) are governed by those services&apos; own privacy policies.</p>

      <h2 id="storage">6. Cookies and Device Storage</h2>
      <p>We do not use advertising or analytics cookies. Our website uses your browser&apos;s storage only for essential purposes:</p>
      <ul>
        <li>your recent searches, saved only in your own browser so you can repeat them, and never sent to us;</li>
        <li>a note that you have already read an article or seen an advertisement in this browser session, so it is not counted twice;</li>
        <li>for signed-in staff only, a login session so they stay signed in.</li>
      </ul>
      <p>You can clear this storage at any time in your browser&apos;s settings.</p>

      <h2 id="retention">7. How Long We Keep Information</h2>
      <ul>
        <li><strong>Newsletter emails:</strong> until you unsubscribe or ask us to remove you.</li>
        <li><strong>Messages to us:</strong> for as long as needed to deal with your message and any follow-up.</li>
        <li><strong>Comments:</strong> while the article is published, unless you ask us to remove your comment. Comments that are not approved are never published, and our editors delete them.</li>
        <li><strong>Spam-protection codes:</strong> they change every day and cannot identify you after that day.</li>
        <li><strong>Staff accounts:</strong> while the person works with us, and deactivated after.</li>
        <li><strong>Facebook information:</strong> until the Page is disconnected, you remove our app, or you ask us to delete it, unless the related content has been published as news.</li>
      </ul>
      <p>We may keep some records for longer where the law requires it or to resolve disputes. Deleted information may remain in backups for a limited time before those backups are replaced.</p>

      <h2 id="security">8. Security</h2>
      <p>
        Our website is served over encrypted HTTPS connections. Access to stored personal information is limited to authorised staff according to their
        role and is enforced by database access rules; access tokens are encrypted. No method of transmission or storage is completely secure, but we
        take reasonable steps to protect your information and will act promptly if we become aware of a problem.
      </p>

      <h2 id="rights">9. Your Rights and Choices</h2>
      <p>Consistent with Nepal&apos;s Individual Privacy Act, 2075 (2018), you can ask us to:</p>
      <ul>
        <li>tell you what personal information we hold about you and give you a copy;</li>
        <li>correct information that is wrong or incomplete;</li>
        <li>delete your information (see our <Link href="/data-deletion">Data Deletion Instructions</Link>);</li>
        <li>stop sending you the newsletter (every newsletter also has an unsubscribe link);</li>
        <li>withdraw consent you have given us.</li>
      </ul>
      <p>Email your request to <a href={`mailto:${SITE.email}`}>{SITE.email}</a>. We may ask you to confirm your identity before acting on it, and we aim to respond within 30 days. We will never ask for your passwords.</p>

      <h2 id="children">10. Children</h2>
      <p>Our news is for a general audience. We do not knowingly collect personal information from children under 16. If you believe a child has given us personal information, please contact us and we will delete it.</p>

      <h2 id="changes">11. Changes to This Policy</h2>
      <p>We may update this policy when our website or the law changes. We will post the new version on this page and change the date at the top. If a change significantly affects how we use your information, we will make it clearly visible on the website.</p>

      <h2 id="contact">12. Contact Us</h2>
      <ContactCard />
      <p>See also: <Link href="/terms">Terms of Service</Link> · <Link href="/data-deletion">Data Deletion Instructions</Link></p>
    </StaticPage>
  );
}
