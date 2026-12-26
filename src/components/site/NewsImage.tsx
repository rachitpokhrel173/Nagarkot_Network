import Image from "next/image";
import { photoSrcSet } from "@/lib/photo";

/**
 * Article image. The browser picks the smallest stored copy that fits the screen; other https images
 * (e.g. older posts imported from Facebook) are shown as-is; missing images get a branded placeholder.
 */
export function NewsImage({ src, alt, sizes, priority, className = "" }: {
  src: string | null | undefined; alt: string; sizes: string; priority?: boolean; className?: string;
}) {
  const valid = Boolean(src && /^https:\/\//.test(src));
  return (
    <div className={`zoom relative overflow-hidden bg-surface ${className}`}>
      {valid ? (
        // eslint-disable-next-line @next/next/no-img-element -- srcset of our own stored copies
        <img
          src={src!}
          srcSet={photoSrcSet(src!)}
          sizes={sizes}
          alt={alt}
          decoding="async"
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : undefined}
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : (
        <div className="absolute inset-0 grid place-items-center bg-gradient-to-br from-surface to-[#e9ecf1]">
          <Image src="/logo.png" alt="" width={96} height={96} className="h-auto w-1/4 max-w-20 opacity-20 grayscale" />
        </div>
      )}
    </div>
  );
}
