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
import { DeveloperCredit } from "./DeveloperCredit";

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

const linkCls = "group/l inline-flex items-center gap-2 transition-colors hover:text-white";
const dot = <span aria-hidden className="h-1 w-1 rounded-full bg-brand transition-transform group-hover/l:scale-150" />;

export async function Footer() {
  const categories = await getCategories();
  return (
    <footer className="mt-16">
      <AdSlot placement="footer" className="mx-auto mb-10 max-w-5xl px-4" />

      {/* Newsletter band */}
      <div className="border-t-4 border-brand bg-navy text-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-5 px-4 py-8 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-4">
            <span className="hidden h-12 w-12 shrink-0 place-items-center rounded-full bg-white/10 sm:grid"><Mail className="h-6 w-6" aria-hidden /></span>
            <div>
              <h3 className="headline text-xl !text-white">न्युजलेटर</h3>
              <p className="text-sm text-white/75">मुख्य समाचार सिधै तपाईंको इमेलमा।</p>
            </div>
          </div>
          <div className="w-full md:max-w-md">
            <NewsletterForm />
          </div>
        </div>
      </div>

      <div className="bg-navy-deep text-[0.93rem] text-white/70">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:grid-cols-2 lg:grid-cols-12">
          {/* Brand */}
          <div className="lg:col-span-4">
            <Link href="/" className="inline-block rounded-2xl bg-white px-5 py-3 shadow-lg" aria-label={`${SITE.name} गृहपृष्ठ`}>
              <Image src="/logo.png" alt={SITE.name} width={626} height={399} sizes="160px" className="h-20 w-auto object-contain" />
            </Link>
            <p className="mt-5 leading-relaxed">{SITE.description}</p>
            <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-lg bg-white/5 px-3 py-2 ring-1 ring-white/10"><dt className="text-xs text-white/50">प्रधान सम्पादक</dt><dd className="font-semibold text-white">{SITE.editor}</dd></div>
              <div className="rounded-lg bg-white/5 px-3 py-2 ring-1 ring-white/10"><dt className="text-xs text-white/50">अध्यक्ष</dt><dd className="font-semibold text-white">{SITE.chairman}</dd></div>
            </dl>
            <ul className="mt-4 space-y-0.5 text-xs text-white/50">
              {SITE.registrations.map((r) => <li key={r}>{r}</li>)}
            </ul>
          </div>

          <nav aria-label="छिटो लिङ्क" className="lg:col-span-2">
            <h3 className="footer-head">छिटो लिङ्क</h3>
            <ul className="space-y-2.5">
              {QUICK.map((l) => <li key={l.href}><Link href={l.href} className={linkCls}>{dot}{l.label}</Link></li>)}
            </ul>
          </nav>

          <nav aria-label="समाचार वर्ग" className="lg:col-span-3">
            <h3 className="footer-head">समाचार वर्ग</h3>
            <ul className="grid grid-cols-2 gap-x-4 gap-y-2.5">
              {categories.map((c) => <li key={c.id}><Link href={categoryPath(c.slug)} className={linkCls}>{dot}{c.name}</Link></li>)}
            </ul>
          </nav>

          <div className="lg:col-span-3">
            <h3 className="footer-head">सम्पर्क</h3>
            <ul className="space-y-3">
              <li><a href={`tel:+977${SITE.phone}`} className="flex items-center gap-3 hover:text-white"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/10"><Phone className="h-4 w-4" aria-hidden /></span>{toNepaliDigits(SITE.phone)}</a></li>
              <li><a href={`mailto:${SITE.email}`} className="flex items-center gap-3 break-all hover:text-white"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/10"><Mail className="h-4 w-4" aria-hidden /></span>{SITE.email}</a></li>
              <li><a href="/rss.xml" className="flex items-center gap-3 hover:text-white"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/10"><Rss className="h-4 w-4" aria-hidden /></span>RSS फिड</a></li>
            </ul>
            <h3 className="footer-head mt-7">हामीलाई पछ्याउनुहोस्</h3>
            <SocialLinks className="flex gap-2" iconClass="h-4 w-4" linkClass="grid h-10 w-10 place-items-center rounded-full bg-white/10 text-white transition-colors hover:bg-brand" />
          </div>
        </div>

        <div className="border-t border-white/10">
          <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-5 text-xs text-white/60 lg:flex-row lg:items-center lg:justify-between">
            <span>© <CopyrightYear /> {SITE.nameEn} ({SITE.name}). सर्वाधिकार सुरक्षित।</span>
            <nav aria-label="नीति" className="flex flex-wrap gap-x-4 gap-y-1">
              {LEGAL.map((l) => <Link key={l.href} href={l.href} className="hover:text-white">{l.label}</Link>)}
            </nav>
            <DeveloperCredit />
          </div>
        </div>
      </div>
    </footer>
  );
}
