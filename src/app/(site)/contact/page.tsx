import type { Metadata } from "next";
import { Mail, Phone } from "lucide-react";
import { SITE, SITE_URL } from "@/lib/env";
import { toNepaliDigits } from "@/lib/format";
import { ContactForm } from "@/components/site/ContactForm";
import { FacebookIcon, WhatsAppIcon } from "@/components/site/BrandIcons";

export const metadata: Metadata = {
  title: "सम्पर्क",
  description: `समाचार, सूचना, सुझाव वा विज्ञापनका लागि ${SITE.name} लाई सम्पर्क गर्नुहोस्।`,
  alternates: { canonical: `${SITE_URL}/contact` },
};

export default function Contact() {
  const items = [
    { href: `mailto:${SITE.email}`, label: "इमेल", value: SITE.email, Icon: Mail },
    { href: `tel:+977${SITE.phone}`, label: "फोन", value: toNepaliDigits(SITE.phone), Icon: Phone },
    { href: SITE.whatsapp, label: "WhatsApp", value: toNepaliDigits(SITE.phone), Icon: WhatsAppIcon },
    { href: SITE.facebook, label: "Facebook", value: SITE.nameEn, Icon: FacebookIcon },
  ];
  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <header className="max-w-3xl border-b border-line pb-6">
        <div className="text-sm font-bold uppercase tracking-wider text-brand">Contact us</div>
        <h1 className="headline mt-1 text-[2.4rem]">सम्पर्क</h1>
        <p className="mt-2 text-[1.08rem] text-body">समाचार सूचना, सुझाव, गुनासो, सच्याउनुपर्ने विवरण वा विज्ञापनका लागि हामीलाई लेख्नुहोस्।</p>
      </header>
      <div className="mt-10 grid gap-12 lg:grid-cols-12">
        <section className="lg:col-span-7">
          <h2 className="headline mb-5 text-xl">सन्देश पठाउनुहोस्</h2>
          <ContactForm />
        </section>
        <aside className="lg:col-span-5">
          <h2 className="headline mb-5 text-xl">सिधा सम्पर्क</h2>
          <ul className="space-y-3">
            {items.map(({ href, label, value, Icon }) => (
              <li key={label}>
                <a href={href} target={href.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer" className="flex items-center gap-4 rounded-md border border-line p-4 hover:border-ink">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-brand-soft text-brand"><Icon className="h-5 w-5" /></span>
                  <span className="min-w-0">
                    <span className="block text-sm text-muted">{label}</span>
                    <span className="block break-all font-semibold">{value}</span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
          <dl className="mt-6 space-y-1 text-sm text-muted">
            <div><dt className="inline">प्रधान सम्पादक: </dt><dd className="inline font-semibold text-ink">{SITE.editor}</dd></div>
            <div><dt className="inline">अध्यक्ष: </dt><dd className="inline font-semibold text-ink">{SITE.chairman}</dd></div>
            {SITE.registrations.map((r) => <div key={r}>{r}</div>)}
          </dl>
        </aside>
      </div>
    </div>
  );
}
