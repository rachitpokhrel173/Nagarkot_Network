import type { Metadata } from "next";
import Link from "next/link";
import { SITE, SITE_URL } from "@/lib/env";
import { StaticPage } from "@/components/site/StaticPage";

export const metadata: Metadata = {
  title: "हाम्रो बारेमा",
  description: `${SITE.name} (${SITE.nameEn}) — ${SITE.description}`,
  alternates: { canonical: `${SITE_URL}/about` },
};

export default function About() {
  return (
    <StaticPage kicker="About us" title="हाम्रो बारेमा" intro={<><strong>{SITE.name}</strong> ({SITE.nameEn}) नेपालको डिजिटल समाचार माध्यम हो। {SITE.description}</>}>
      <h2>हामी को हौं</h2>
      <p>
        नगरकोट नेटवर्कले नगरकोट, भक्तपुर र देशभरका स्थानीय तथा राष्ट्रिय समाचार, राजनीति, अर्थ, शिक्षा, स्वास्थ्य, प्रविधि, खेलकुद र
        समाजका विषयमा समाचार प्रकाशन गर्दछ। स्थानीय समुदायका आवाज र सरोकारलाई राष्ट्रिय बहससम्म पुर्‍याउनु हाम्रो उद्देश्य हो।
      </p>

      <h2>नेतृत्व</h2>
      <ul>
        <li><strong>प्रधान सम्पादक:</strong> {SITE.editor}</li>
        <li><strong>अध्यक्ष:</strong> {SITE.chairman}</li>
      </ul>
      <p>हाम्रो सम्पादकीय र समाचार टोलीबारे <Link href="/team">हाम्रो टिम</Link> पृष्ठमा हेर्नुहोस्।</p>

      <h2>दर्ता</h2>
      <ul>
        {SITE.registrations.map((r) => <li key={r}>{r}</li>)}
      </ul>

      <h2>सम्पादकीय सिद्धान्त</h2>
      <p>
        हामी नेपालको पत्रकार आचारसंहिता अनुसार तथ्यपूर्ण, सन्तुलित र स्वतन्त्र समाचार प्रकाशन गर्न प्रतिबद्ध छौं। गल्ती भएमा सच्याउँछौं।
        विस्तृत जानकारी <Link href="/editorial-policy">सम्पादकीय नीति</Link> मा छ।
      </p>

      <h2>सम्पर्क</h2>
      <p>
        समाचार, सूचना, सुझाव वा गुनासोका लागि <a href={`mailto:${SITE.email}`}>{SITE.email}</a> मा इमेल गर्नुहोस् वा{" "}
        <a href={`tel:+977${SITE.phone}`}>{SITE.phone}</a> मा सम्पर्क गर्नुहोस्। <Link href="/contact">सम्पर्क फारम</Link> पनि प्रयोग गर्न सक्नुहुन्छ।
      </p>
    </StaticPage>
  );
}
