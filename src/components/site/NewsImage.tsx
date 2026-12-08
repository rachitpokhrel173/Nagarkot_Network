import Image from "next/image";

const SUPABASE = /^https:\/\/[a-z0-9-]+\.supabase\.co\/storage\/v1\/object\/public\//;

/**
 * Article image. Supabase Storage images are resized/optimised by next/image; other https images
 * (e.g. older posts imported from Facebook) are shown as-is; missing images get a branded placeholder.
 */
export function NewsImage({ src, alt, sizes, priority, className = "" }: {
  src: string | null | undefined; alt: string; sizes: string; priority?: boolean; className?: string;
}) {
  const valid = Boolean(src && /^https:\/\//.test(src));
  return (
    <div className={`zoom relative overflow-hidden bg-surface ${className}`}>
      {valid ? (
        <Image
          src={src!}
          alt={alt}
          fill
          sizes={sizes}
          priority={priority}
          unoptimized={!SUPABASE.test(src!)}
          className="object-cover"
        />
      ) : (
        <div className="absolute inset-0 grid place-items-center bg-gradient-to-br from-surface to-[#e9ecf1]">
          <Image src="/logo.png" alt="" width={96} height={96} className="h-auto w-1/4 max-w-20 opacity-20 grayscale" />
        </div>
      )}
    </div>
  );
}
