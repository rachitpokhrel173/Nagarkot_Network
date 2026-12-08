import type { Metadata } from "next";
import { SITE, SITE_URL } from "@/lib/env";
import { AD_PLACEMENT_LABEL, AD_PLACEMENTS } from "@/lib/types";
import { StaticPage } from "@/components/site/StaticPage";

export const metadata: Metadata = {
  title: "विज्ञापन",
  description: `${SITE.name} मा विज्ञापन दिन सम्पर्क गर्नुहोस्।`,
  alternates: { canonical: `${SITE_URL}/advertise` },
};

const NE: Record<string, string> = {
  header: "हेडर ब्यानर — हरेक पृष्ठको माथि",
  home_banner: "गृहपृष्ठ ब्यानर — मुख्य समाचारमुनि",
  sidebar: "साइडबार — गृहपृष्ठ, समाचार र वर्ग पृष्ठको दायाँ भाग",
  category: "वर्ग पृष्ठ ब्यानर",
  in_article: "समाचारभित्र — समाचारको बीचमा",
  footer: "फुटर ब्यानर — हरेक पृष्ठको तल",
};

export default function Advertise() {
  const subject = encodeURIComponent("विज्ञापनसम्बन्धी जानकारी – Nagarkot Network");
  return (
    <StaticPage kicker="Advertise with us" title="विज्ञापनका लागि" intro="आफ्नो व्यवसाय, सेवा वा सूचना नगरकोट नेटवर्कका पाठकसम्म पुर्‍याउन हामीसँग सम्पर्क गर्नुहोस्।">
      <h2>विज्ञापन स्थानहरू</h2>
      <ul>
        {AD_PLACEMENTS.map((p) => <li key={p}>{NE[p] ?? AD_PLACEMENT_LABEL[p]}</li>)}
      </ul>
      <p>विज्ञापन निश्चित अवधिका लागि राखिन्छ र &ldquo;विज्ञापन&rdquo; भनी स्पष्ट देखाइन्छ। विज्ञापनको दर, अवधि र आकारबारे जानकारीका लागि सम्पर्क गर्नुहोस्।</p>
      <h2>सम्पर्क</h2>
      <p>
        इमेल: <a href={`mailto:${SITE.email}?subject=${subject}`}>{SITE.email}</a><br />
        फोन / WhatsApp: <a href={`tel:+977${SITE.phone}`}>{SITE.phone}</a>
      </p>
      <h2>नियम</h2>
      <p>विज्ञापनले समाचारको सम्पादकीय निर्णयमा कुनै प्रभाव पार्दैन। भ्रामक, गैरकानुनी वा घृणायुक्त विज्ञापन स्वीकार गरिँदैन।</p>
    </StaticPage>
  );
}
