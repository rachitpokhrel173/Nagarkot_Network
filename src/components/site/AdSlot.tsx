import { photoSrcSet } from "@/lib/photo";
import { getAds } from "@/lib/queries";
import type { AdPlacement } from "@/lib/types";
import { AdImpressions } from "./AdImpressions";

const SIZES: Record<AdPlacement, string> = {
  header: "max-h-[90px]",
  home_banner: "max-h-[160px]",
  sidebar: "",
  category: "max-h-[160px]",
  in_article: "max-h-[280px]",
  footer: "max-h-[120px]",
};

/**
 * Advertisement(s) for a placement, managed in Admin → Advertisements. Renders nothing when no ad
 * is active (only currently running ads are readable by the public). Clicks go through /go/ad/:id
 * so they can be counted; links are marked sponsored.
 */
export async function AdSlot({ placement, className = "", max = 1 }: { placement: AdPlacement; className?: string; max?: number }) {
  const ads = (await getAds()).filter((a) => a.placement === placement).slice(0, max);
  if (!ads.length) return null;
  return (
    <aside aria-label="विज्ञापन" className={className}>
      <AdImpressions ids={ads.map((a) => a.id)} />
      <div className="space-y-3">
        {ads.map((ad) => {
          // eslint-disable-next-line @next/next/no-img-element -- ad creatives are arbitrary sizes/hosts
          const img = <img src={ad.image_url} srcSet={photoSrcSet(ad.image_url)} sizes="(max-width:1024px) 100vw, 1280px" alt={ad.alt_text || ad.title} loading="lazy" className={`mx-auto h-auto w-full object-contain ${SIZES[placement]}`} />;
          return (
            <div key={ad.id}>
              <div className="mb-1 text-center text-[10px] uppercase tracking-[0.2em] text-muted/70">विज्ञापन</div>
              {ad.link_url ? (
                <a href={`/go/ad/${ad.id}`} target="_blank" rel="sponsored noopener" className="block">{img}</a>
              ) : (
                img
              )}
            </div>
          );
        })}
      </div>
    </aside>
  );
}
