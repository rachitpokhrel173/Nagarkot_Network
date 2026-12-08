import { Header } from "@/components/site/Header";
import { BreakingTicker } from "@/components/site/BreakingTicker";
import { Footer } from "@/components/site/Footer";
import { JsonLd } from "@/components/site/JsonLd";
import { SITE, SITE_URL, isSupabaseConfigured } from "@/lib/env";

const organization = {
  "@context": "https://schema.org",
  "@type": "NewsMediaOrganization",
  "@id": `${SITE_URL}/#organization`,
  name: SITE.nameEn,
  alternateName: SITE.name,
  url: SITE_URL,
  logo: { "@type": "ImageObject", url: `${SITE_URL}/logo.png`, width: 512, height: 512 },
  email: SITE.email,
  telephone: `+977-${SITE.phone}`,
  sameAs: [SITE.facebook, SITE.youtube, SITE.instagram].filter(Boolean),
  publishingPrinciples: `${SITE_URL}/editorial-policy`,
  contactPoint: { "@type": "ContactPoint", contactType: "editorial", email: SITE.email, telephone: `+977-${SITE.phone}`, availableLanguage: ["ne", "en"] },
};

const website = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": `${SITE_URL}/#website`,
  url: SITE_URL,
  name: SITE.name,
  inLanguage: "ne",
  publisher: { "@id": `${SITE_URL}/#organization` },
  potentialAction: { "@type": "SearchAction", target: `${SITE_URL}/search?q={search_term_string}`, "query-input": "required name=search_term_string" },
};

export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded focus:bg-ink focus:px-4 focus:py-2 focus:text-white">
        मुख्य सामग्रीमा जानुहोस्
      </a>
      <JsonLd data={[organization, website]} />
      <Header />
      <BreakingTicker />
      {!isSupabaseConfigured && (
        <div className="bg-amber-100 px-4 py-2 text-center text-sm text-amber-900">
          Supabase is not configured yet — copy <code>.env.example</code> to <code>.env.local</code> and fill it in (see README).
        </div>
      )}
      <main id="main" className="flex-1">{children}</main>
      <Footer />
    </>
  );
}
