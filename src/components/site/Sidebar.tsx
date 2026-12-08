import { getLatest, getPopular, getTrending } from "@/lib/queries";
import { HeadlineItem, SectionHeader } from "./NewsCards";
import { AdSlot } from "./AdSlot";
import { FacebookIcon } from "./BrandIcons";
import { SITE } from "@/lib/env";

/** Standard right column: sidebar ad, most read, trending (and optionally latest). */
export async function Sidebar({ latest = false, excludeId }: { latest?: boolean; excludeId?: number }) {
  const [popular, trending, recent] = await Promise.all([getPopular(7), getTrending(6), latest ? getLatest(8) : Promise.resolve([])]);
  const notSelf = <T extends { id: number }>(xs: T[]) => xs.filter((x) => x.id !== excludeId);
  return (
    <div className="space-y-10">
      <AdSlot placement="sidebar" max={2} />
      {latest && notSelf(recent).length > 0 && (
        <section>
          <SectionHeader title="ताजा अपडेट" href="/latest" />
          {notSelf(recent).slice(0, 6).map((n) => <HeadlineItem key={n.id} n={n} />)}
        </section>
      )}
      {notSelf(popular).length > 0 && (
        <section>
          <SectionHeader title="धेरै पढिएको" />
          {notSelf(popular).slice(0, 6).map((n, i) => <HeadlineItem key={n.id} n={n} rank={i + 1} />)}
        </section>
      )}
      {notSelf(trending).length > 0 && (
        <section>
          <SectionHeader title="ट्रेन्डिङ" />
          {notSelf(trending).slice(0, 5).map((n) => <HeadlineItem key={n.id} n={n} />)}
        </section>
      )}
      <a href={SITE.facebook} target="_blank" rel="noopener noreferrer" className="flex items-center gap-4 rounded-md bg-[#1877F2] p-5 text-white hover:bg-[#1468d6]">
        <FacebookIcon className="h-9 w-9 shrink-0" />
        <span>
          <span className="block font-bold">Facebook मा फलो गर्नुहोस्</span>
          <span className="text-sm text-white/80">ताजा समाचार तपाईंको फिडमा</span>
        </span>
      </a>
    </div>
  );
}
