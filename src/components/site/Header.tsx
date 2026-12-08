import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { CloudSun, PlayCircle, TrendingUp, Zap } from "lucide-react";
import { getCategories, getTags } from "@/lib/queries";
import { getWeather } from "@/lib/weather";
import { SITE } from "@/lib/env";
import { categoryPath, tagPath, toNepaliDigits } from "@/lib/format";
import { TodayDate } from "./TodayDate";
import { HeaderControls, HeaderControlsFallback } from "./HeaderControls";
import { AdSlot } from "./AdSlot";
import { SocialLinks } from "./SocialLinks";
import { NavLinkList, NavLinks } from "./NavLinks";
import { MastheadMenuButton, MastheadSearchButton } from "./MastheadButtons";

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
    <span className="hidden items-center gap-1.5 text-[13px] text-muted md:flex" title={w.label}>
      <CloudSun className="h-4 w-4 text-navy" aria-hidden />
      {w.place} {toNepaliDigits(w.tempC)}°C
    </span>
  );
}

/** Most-used tags as a scrollable strip. Renders nothing until articles have tags. */
async function TrendingTags() {
  const tags = await getTags(16);
  if (tags.length === 0) return null;
  return (
    <div className="border-b border-line bg-surface">
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-2.5">
        <span className="flex shrink-0 items-center gap-1.5 text-sm font-bold text-navy">
          <TrendingUp className="h-4 w-4" aria-hidden /> ट्रेन्डिङ
        </span>
        <div className="no-scrollbar flex min-w-0 flex-1 gap-2 overflow-x-auto overflow-y-hidden py-0.5">
          {tags.map((t) => (
            <Link key={t.id} href={tagPath(t.slug)} className="whitespace-nowrap rounded-full border border-line bg-white px-3.5 py-1 text-sm text-ink-2 transition-colors hover:border-navy hover:bg-navy hover:text-white">
              {t.name}
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

export async function Header() {
  const categories = await getCategories();
  const navItems = [{ href: "/", label: "गृहपृष्ठ" }, ...categories.map((c) => ({ href: categoryPath(c.slug), label: c.name }))];
  return (
    <header>
      {/* Masthead: menu + date | logo card hanging from the red top edge | search + social */}
      <div className="border-t-4 border-brand bg-white">
        <div className="mx-auto grid max-w-7xl grid-cols-[1fr_auto_1fr] items-start gap-3 px-3 sm:px-4">
          <div className="flex min-w-0 items-center gap-2 self-center sm:gap-3">
            <MastheadMenuButton />
            <div className="hidden min-w-0 flex-col gap-0.5 text-sm sm:flex">
              <TodayDate strong="font-semibold text-ink-2" soft="text-muted" />
              <Suspense fallback={null}>
                <WeatherBadge />
              </Suspense>
            </div>
          </div>

          {/* Logo only: it already carries the name. Sized to be read easily. */}
          <Link href="/" className="group -mt-px block rounded-b-2xl border-x border-b border-line bg-white px-3 pb-2.5 pt-2 shadow-[0_12px_30px_-14px_rgba(23,71,154,0.45)] sm:px-6 sm:pb-3.5 sm:pt-3" aria-label={`${SITE.name} गृहपृष्ठ`}>
            <Image
              src="/logo.png"
              alt={SITE.name}
              width={626}
              height={399}
              priority
              sizes="(min-width: 1024px) 176px, (min-width: 640px) 150px, 88px"
              className="h-14 w-auto object-contain transition-transform duration-300 group-hover:scale-[1.03] sm:h-24 lg:h-28"
            />
          </Link>

          <div className="flex items-center justify-end gap-2 self-center">
            <SocialLinks
              className="hidden items-center gap-1.5 md:flex"
              iconClass="h-4 w-4"
              linkClass="grid h-9 w-9 place-items-center rounded-full border border-line text-navy transition-colors hover:border-navy hover:bg-navy hover:text-white"
            />
            <MastheadSearchButton />
          </div>
        </div>
        <div className="h-3 sm:h-4" />
      </div>

      {/* Main navigation in the logo blue, red rule above, sticky while scrolling */}
      <nav aria-label="मुख्य मेनु" className="sticky top-0 z-40 border-t-[3px] border-t-brand bg-navy shadow-[0_2px_10px_-4px_rgba(18,56,124,0.6)]">
        <div className="mx-auto flex max-w-7xl items-center gap-2 px-2 sm:px-4">
          <Suspense fallback={<NavLinkList items={navItems} />}>
            <NavLinks items={navItems} />
          </Suspense>
          <div className="hidden shrink-0 items-center gap-2 lg:flex">
            <Link href="/latest" className="flex items-center gap-1.5 rounded-lg bg-brand px-3.5 py-2 text-sm font-bold text-white shadow-sm transition-colors hover:bg-brand-dark">
              <Zap className="h-4 w-4" aria-hidden /> ताजा
            </Link>
            <Link href="/videos" className="flex items-center gap-1.5 rounded-lg border border-white/60 px-3.5 py-2 text-sm font-bold text-white transition-colors hover:bg-white hover:text-navy">
              <PlayCircle className="h-4 w-4" aria-hidden /> भिडियो
            </Link>
          </div>
          <div className="flex shrink-0 items-center border-l border-white/20 pl-1">
            <Suspense fallback={<HeaderControlsFallback />}>
              <HeaderControls categories={categories.map(({ slug, name }) => ({ slug, name }))} pages={INFO_PAGES} />
            </Suspense>
          </div>
        </div>
      </nav>

      <TrendingTags />
      <AdSlot placement="header" className="mx-auto hidden w-full max-w-[728px] pt-4 lg:block" />
    </header>
  );
}
