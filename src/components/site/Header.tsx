import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { Mail, Phone, CloudSun } from "lucide-react";
import { getCategories } from "@/lib/queries";
import { getWeather } from "@/lib/weather";
import { SITE } from "@/lib/env";
import { categoryPath, toNepaliDigits } from "@/lib/format";
import { TodayDate } from "./TodayDate";
import { HeaderControls, HeaderControlsFallback } from "./HeaderControls";
import { AdSlot } from "./AdSlot";
import { SocialLinks } from "./SocialLinks";
import { NavLinkList, NavLinks } from "./NavLinks";

export const INFO_PAGES = [
  { href: "/about", label: "हाम्रो बारेमा" },
  { href: "/team", label: "हाम्रो टिम" },
  { href: "/contact", label: "सम्पर्क" },
  { href: "/advertise", label: "विज्ञापन" },
  { href: "/editorial-policy", label: "सम्पादकीय नीति" },
  { href: "/privacy-policy", label: "गोपनीयता नीति" },
];

async function WeatherBadge() {
  const w = await getWeather();
  if (!w) return null;
  return (
    <span className="hidden items-center gap-1.5 md:flex" title={w.label}>
      <CloudSun className="h-3.5 w-3.5" aria-hidden />
      {w.place} {toNepaliDigits(w.tempC)}°C{w.label && <span className="text-white/50">· {w.label}</span>}
    </span>
  );
}

export async function Header() {
  const categories = await getCategories();
  const navItems = [{ href: "/", label: "गृहपृष्ठ" }, ...categories.map((c) => ({ href: categoryPath(c.slug), label: c.name }))];
  return (
    <header>
      {/* Top information bar */}
      <div className="bg-ink text-[12.5px] text-white/70">
        <div className="mx-auto flex h-9 max-w-7xl items-center justify-between gap-4 px-4">
          <div className="flex min-w-0 items-center gap-4">
            <TodayDate />
            <Suspense fallback={null}>
              <WeatherBadge />
            </Suspense>
          </div>
          <div className="flex items-center gap-4">
            <a href={`tel:+977${SITE.phone}`} className="hidden items-center gap-1.5 hover:text-white lg:flex">
              <Phone className="h-3.5 w-3.5" aria-hidden /> {toNepaliDigits(SITE.phone)}
            </a>
            <a href={`mailto:${SITE.email}`} className="hidden items-center gap-1.5 hover:text-white lg:flex">
              <Mail className="h-3.5 w-3.5" aria-hidden /> {SITE.email}
            </a>
            <SocialLinks className="flex items-center gap-3" iconClass="h-3.5 w-3.5" />
          </div>
        </div>
      </div>

      {/* Masthead: centred, newspaper style */}
      <div className="mx-auto flex max-w-7xl flex-col items-center gap-4 px-4 py-5 sm:py-7">
        <Link href="/" className="group flex flex-col items-center text-center" aria-label={`${SITE.name} गृहपृष्ठ`}>
          <span className="flex items-center gap-3 sm:gap-4">
            <Image src="/logo.png" alt="" width={88} height={88} priority className="h-12 w-12 object-contain transition-transform group-hover:scale-105 sm:h-[4.5rem] sm:w-[4.5rem]" />
            <span className="headline text-[1.9rem] leading-none sm:text-[2.9rem]">
              नगरकोट <span className="text-brand">नेटवर्क</span>
            </span>
          </span>
          <span className="mt-3 flex items-center gap-3 text-muted" aria-hidden>
            <span className="hidden h-px w-10 bg-line sm:block" />
            <span className="text-[11px] font-semibold sm:text-xs">
              <span className="uppercase tracking-[0.22em]">{SITE.nameEn}</span>
              <span className="mx-2 text-brand">•</span>
              {SITE.tagline}
            </span>
            <span className="hidden h-px w-10 bg-line sm:block" />
          </span>
        </Link>
        <AdSlot placement="header" className="hidden w-full max-w-[728px] lg:block" />
      </div>

      {/* Main navigation */}
      <nav aria-label="मुख्य मेनु" className="sticky top-0 z-40 border-y border-line bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/85">
        <div className="mx-auto flex max-w-7xl items-center px-2 sm:px-4">
          <Suspense fallback={<NavLinkList items={navItems} />}>
            <NavLinks items={navItems} />
          </Suspense>
          <div className="ml-auto flex items-center border-l border-line pl-1">
            <Suspense fallback={<HeaderControlsFallback />}>
              <HeaderControls categories={categories.map(({ slug, name }) => ({ slug, name }))} pages={INFO_PAGES} />
            </Suspense>
          </div>
        </div>
      </nav>
    </header>
  );
}
