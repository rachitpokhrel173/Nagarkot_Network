import { SITE } from "@/lib/env";
import { FacebookIcon, InstagramIcon, WhatsAppIcon, YouTubeIcon } from "./BrandIcons";

/** Real social profiles only: Facebook + WhatsApp always; YouTube/Instagram when set in the environment. */
export function SocialLinks({ className = "", iconClass = "h-4 w-4", linkClass = "hover:text-white" }: { className?: string; iconClass?: string; linkClass?: string }) {
  const links = [
    { href: SITE.facebook, label: "Facebook", Icon: FacebookIcon },
    { href: SITE.whatsapp, label: "WhatsApp", Icon: WhatsAppIcon },
    ...(SITE.youtube ? [{ href: SITE.youtube, label: "YouTube", Icon: YouTubeIcon }] : []),
    ...(SITE.instagram ? [{ href: SITE.instagram, label: "Instagram", Icon: InstagramIcon }] : []),
  ];
  return (
    <div className={className}>
      {links.map(({ href, label, Icon }) => (
        <a key={label} href={href} target="_blank" rel="noopener noreferrer" aria-label={label} title={label} className={linkClass}>
          <Icon className={iconClass} />
        </a>
      ))}
    </div>
  );
}
