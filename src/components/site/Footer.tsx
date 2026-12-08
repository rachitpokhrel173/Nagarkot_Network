import Image from "next/image";
import Link from "next/link";
import { Mail, Phone, Rss } from "lucide-react";
import { getCategories } from "@/lib/queries";
import { SITE } from "@/lib/env";
import { categoryPath, toNepaliDigits } from "@/lib/format";
import { NewsletterForm } from "./NewsletterForm";
import { SocialLinks } from "./SocialLinks";
import { AdSlot } from "./AdSlot";
import { CopyrightYear } from "./CopyrightYear";

const QUICK = [
  { href: "/", label: "गृहपृष्ठ" },
  { href: "/latest", label: "ताजा समाचार" },
  { href: "/videos", label: "भिडियो समाचार" },
  { href: "/photos", label: "फोटो ग्यालरी" },
  { href: "/about", label: "हाम्रो बारेमा" },
  { href: "/team", label: "हाम्रो टिम" },
  { href: "/contact", label: "सम्पर्क" },
  { href: "/advertise", label: "विज्ञापनका लागि" },
];

const LEGAL = [
  { href: "/editorial-policy", label: "सम्पादकीय नीति" },
  { href: "/privacy-policy", label: "Privacy Policy" },
  { href: "/terms", label: "Terms of Service" },
  { href: "/data-deletion", label: "Data Deletion Instructions" },
];

export async function Footer() {
  const categories = await getCategories();
  return (
    <footer className="mt-16">
      <AdSlot placement="footer" className="mx-auto mb-10 max-w-5xl px-4" />
      <div className="bg-ink text-[0.92rem] text-white/65">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:grid-cols-2 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <Link href="/" className="flex items-center gap-3">
              <Image src="/logo.png" alt="" width={56} height={56} className="h-14 w-14 rounded bg-white object-contain p-1" />
              <div>
                <div className="headline text-2xl text-white">नगरकोट <span className="text-[#ff5a6e]">नेटवर्क</span></div>
                <div className="text-xs uppercase tracking-[0.2em] text-white/45">{SITE.nameEn}</div>
              </div>
            </Link>
            <p className="mt-4 leading-relaxed">{SITE.description}</p>
            <dl className="mt-4 space-y-1 text-sm">
              <div><dt className="inline text-white/45">प्रधान सम्पादक: </dt><dd className="inline text-white/85">{SITE.editor}</dd></div>
              <div><dt className="inline text-white/45">अध्यक्ष: </dt><dd className="inline text-white/85">{SITE.chairman}</dd></div>
            </dl>
            <ul className="mt-3 space-y-0.5 text-xs text-white/45">
              {SITE.registrations.map((r) => <li key={r}>{r}</li>)}
            </ul>
          </div>

          <nav aria-label="छिटो लिङ्क" className="lg:col-span-2">
            <h3 className="mb-3 font-bold text-white">छिटो लिङ्क</h3>
            <ul className="space-y-2">
              {QUICK.map((l) => <li key={l.href}><Link href={l.href} className="hover:text-white">{l.label}</Link></li>)}
            </ul>
          </nav>

          <nav aria-label="समाचार वर्ग" className="lg:col-span-3">
            <h3 className="mb-3 font-bold text-white">समाचार वर्ग</h3>
            <ul className="grid grid-cols-2 gap-x-4 gap-y-2">
              {categories.map((c) => <li key={c.id}><Link href={categoryPath(c.slug)} className="hover:text-white">{c.name}</Link></li>)}
            </ul>
          </nav>

          <div className="lg:col-span-3">
            <h3 className="mb-3 font-bold text-white">सम्पर्क</h3>
            <ul className="space-y-2">
              <li><a href={`tel:+977${SITE.phone}`} className="flex items-center gap-2 hover:text-white"><Phone className="h-4 w-4" aria-hidden />{toNepaliDigits(SITE.phone)}</a></li>
              <li><a href={`mailto:${SITE.email}`} className="flex items-center gap-2 break-all hover:text-white"><Mail className="h-4 w-4 shrink-0" aria-hidden />{SITE.email}</a></li>
              <li><a href="/rss.xml" className="flex items-center gap-2 hover:text-white"><Rss className="h-4 w-4" aria-hidden />RSS फिड</a></li>
            </ul>
            <SocialLinks className="mt-4 flex gap-2" iconClass="h-4 w-4" linkClass="grid h-9 w-9 place-items-center rounded-full bg-white/10 text-white hover:bg-brand" />
            <h3 className="mb-2 mt-7 font-bold text-white">न्युजलेटर</h3>
            <p className="mb-3 text-sm">मुख्य समाचार सिधै तपाईंको इमेलमा।</p>
            <NewsletterForm />
          </div>
        </div>

        <div className="border-t border-white/10">
          <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-5 text-xs sm:flex-row sm:items-center sm:justify-between">
            <span>© <CopyrightYear /> {SITE.nameEn} ({SITE.name}). सर्वाधिकार सुरक्षित।</span>
            <nav aria-label="नीति" className="flex flex-wrap gap-x-4 gap-y-1">
              {LEGAL.map((l) => <Link key={l.href} href={l.href} className="hover:text-white">{l.label}</Link>)}
            </nav>
          </div>
        </div>
      </div>
    </footer>
  );
}
