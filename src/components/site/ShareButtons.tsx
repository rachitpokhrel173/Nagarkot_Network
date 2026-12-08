"use client";
import { useState } from "react";
import { Check, Link2, Share2 } from "lucide-react";
import { FacebookIcon, MessengerIcon, WhatsAppIcon, XIcon } from "./BrandIcons";

/**
 * Share controls. `layout="rail"` is the sticky vertical bar beside the article on desktop;
 * `layout="bar"` is the horizontal row (mobile, and below the article).
 * Messenger uses Facebook's Send dialog when the Meta App ID is public, else the messenger app link.
 */
export function ShareButtons({ url, title, appId, layout = "bar" }: { url: string; title: string; appId?: string; layout?: "bar" | "rail" }) {
  const [copied, setCopied] = useState(false);
  const u = encodeURIComponent(url);
  const messenger = appId
    ? `https://www.facebook.com/dialog/send?app_id=${encodeURIComponent(appId)}&link=${u}&redirect_uri=${u}`
    : `fb-messenger://share/?link=${u}`;
  const links = [
    { label: "Facebook मा शेयर", href: `https://www.facebook.com/sharer/sharer.php?u=${u}`, Icon: FacebookIcon, cls: "bg-[#1877F2] hover:bg-[#1468d6]" },
    { label: "Messenger मा पठाउनुहोस्", href: messenger, Icon: MessengerIcon, cls: "bg-[#0084FF] hover:bg-[#0070d9]" },
    { label: "WhatsApp मा शेयर", href: `https://wa.me/?text=${encodeURIComponent(`${title}\n${url}`)}`, Icon: WhatsAppIcon, cls: "bg-[#25D366] hover:bg-[#1ebe5a]" },
    { label: "X मा शेयर", href: `https://x.com/intent/post?url=${u}&text=${encodeURIComponent(title)}`, Icon: XIcon, cls: "bg-black hover:bg-neutral-800" },
  ];

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const t = document.createElement("textarea");
      t.value = url;
      document.body.appendChild(t);
      t.select();
      document.execCommand("copy");
      t.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function nativeShare() {
    try {
      await navigator.share({ title, url });
    } catch {}
  }

  const rail = layout === "rail";
  const btn = rail ? "grid h-10 w-10 place-items-center rounded-full text-white transition" : "grid h-10 w-10 place-items-center rounded-full text-white transition";

  return (
    <div className={rail ? "flex flex-col items-center gap-2" : "flex flex-wrap items-center gap-2"}>
      <span className={rail ? "mb-1 text-[11px] font-bold uppercase tracking-wider text-muted" : "mr-1 text-sm font-semibold text-muted"}>शेयर</span>
      {links.map(({ label, href, Icon, cls }) => (
        <a key={label} href={href} target="_blank" rel="noopener noreferrer" aria-label={label} title={label} className={`${btn} ${cls}`}>
          <Icon className="h-[18px] w-[18px]" />
        </a>
      ))}
      <button type="button" onClick={copy} aria-label="लिङ्क कपी गर्नुहोस्" title="लिङ्क कपी गर्नुहोस्" className={`${btn} border border-line bg-white !text-ink hover:border-ink`}>
        {copied ? <Check className="h-[18px] w-[18px] text-green-600" /> : <Link2 className="h-[18px] w-[18px]" />}
      </button>
      {!rail && (
        <button type="button" onClick={nativeShare} aria-label="अन्य एपमा शेयर" className={`${btn} border border-line bg-white !text-ink hover:border-ink sm:hidden`}>
          <Share2 className="h-[18px] w-[18px]" />
        </button>
      )}
      <span role="status" aria-live="polite" className={copied ? "text-xs font-semibold text-green-700" : "sr-only"}>{copied ? "लिङ्क कपी भयो" : ""}</span>
    </div>
  );
}
