"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  BarChart3, FileText, FolderTree, Image as ImageIcon, LayoutDashboard, Mail, Megaphone, Menu, MessageSquare, PenSquare,
  Settings, Share2, Tags, Users, X, Inbox, History, UserCircle, Plus,
} from "lucide-react";
import type { Permission } from "@/lib/roles";

type Item = { href: string; label: string; icon: React.ComponentType<{ className?: string }>; perm?: Permission; badge?: number };

type Badges = { review: number; comments: number; messages: number; fbFailed: number };

export function AdminNav({ perms, badges, account, avatar }: { perms: Permission[]; badges: Badges; account: React.ReactNode; avatar: React.ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [lastPath, setLastPath] = useState(path);
  if (path !== lastPath) {
    setLastPath(path);
    setOpen(false);
  }

  // While the mobile menu is open: no page scrolling behind it, Escape closes it.
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = prev; window.removeEventListener("keydown", onKey); };
  }, [open]);

  const groups: { title?: string; items: Item[] }[] = [
    {
      items: [
        { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
        { href: "/admin/news/new", label: "Write news", icon: PenSquare, perm: "news.create" },
        { href: "/admin/news", label: "All news", icon: FileText, badge: badges.review },
      ],
    },
    {
      title: "Content",
      items: [
        { href: "/admin/categories", label: "Categories", icon: FolderTree, perm: "categories.manage" },
        { href: "/admin/tags", label: "Tags", icon: Tags, perm: "tags.manage" },
        { href: "/admin/media", label: "Media library", icon: ImageIcon, perm: "media.upload" },
        { href: "/admin/comments", label: "Comments", icon: MessageSquare, perm: "comments.moderate", badge: badges.comments },
        { href: "/admin/ads", label: "Advertisements", icon: Megaphone, perm: "ads.manage" },
      ],
    },
    {
      title: "Audience",
      items: [
        { href: "/admin/facebook", label: "Facebook publishing", icon: Share2, perm: "facebook.publish", badge: badges.fbFailed },
        { href: "/admin/analytics", label: "Analytics", icon: BarChart3, perm: "analytics.view" },
        { href: "/admin/messages", label: "Messages", icon: Inbox, perm: "messages.view", badge: badges.messages },
        { href: "/admin/subscribers", label: "Newsletter", icon: Mail, perm: "subscribers.view" },
      ],
    },
    {
      title: "Administration",
      items: [
        { href: "/admin/users", label: "Users & roles", icon: Users, perm: "users.manage" },
        { href: "/admin/activity", label: "Activity log", icon: History },
        { href: "/admin/settings", label: "Settings", icon: Settings, perm: "settings.manage" },
        { href: "/admin/profile", label: "My profile", icon: UserCircle },
      ],
    },
  ];

  const isActive = (href: string) => {
    if (href === "/admin") return path === "/admin";
    if (href === "/admin/news") return path === "/admin/news" || (/^\/admin\/news\/\d+/.test(path));
    return path === href || path.startsWith(href + "/");
  };

  const nav = (
    <nav aria-label="Admin" className="space-y-5 px-3 py-4">
      {groups.map((g, gi) => {
        const items = g.items.filter((i) => !i.perm || perms.includes(i.perm));
        if (!items.length) return null;
        return (
          <div key={gi}>
            {g.title && <div className="px-3 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-white/40">{g.title}</div>}
            <ul className="space-y-0.5">
              {items.map(({ href, label, icon: Icon, badge }) => (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={isActive(href) ? "page" : undefined}
                    className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition lg:py-2 ${isActive(href) ? "bg-white/12 text-white" : "text-white/70 hover:bg-white/6 hover:text-white"}`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="flex-1">{label}</span>
                    {badge ? <span className="rounded-full bg-brand px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">{badge > 99 ? "99+" : badge}</span> : null}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </nav>
  );

  const has = (p: Permission) => perms.includes(p);
  const otherAlerts = badges.comments + badges.messages + badges.fbFailed;
  const tabs: (Item & { primary?: boolean })[] = [
    { href: "/admin", label: "Home", icon: LayoutDashboard },
    { href: "/admin/news", label: "News", icon: FileText, badge: badges.review },
    ...(has("news.create") ? [{ href: "/admin/news/new", label: "Write", icon: Plus, primary: true }] : []),
    has("media.upload")
      ? { href: "/admin/media", label: "Media", icon: ImageIcon }
      : has("comments.moderate")
        ? { href: "/admin/comments", label: "Comments", icon: MessageSquare, badge: badges.comments }
        : { href: "/admin/profile", label: "Profile", icon: UserCircle },
  ];
  const count = (n: number) => (n > 99 ? "99+" : n);

  return (
    <>
      <div className="hidden flex-1 overflow-y-auto lg:block">{nav}</div>

      {/* phone / tablet: top-bar buttons */}
      <div className="flex shrink-0 items-center lg:hidden">
        <Link href="/admin/profile" aria-label="My profile" className="grid h-11 w-11 place-items-center">{avatar}</Link>
        <button type="button" onClick={() => setOpen(true)} className="relative grid h-11 w-11 place-items-center text-white" aria-label="Open menu" aria-expanded={open}>
          <Menu className="h-6 w-6" />
          {otherAlerts > 0 && <span className="absolute right-2 top-2 h-2.5 w-2.5 rounded-full bg-brand ring-2 ring-ink" />}
        </button>
      </div>

      {/* phone / tablet: bottom tab bar (hidden while the article editor shows its own action bar) */}
      <nav aria-label="Quick" className="admin-tabbar fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        <ul className="mx-auto flex max-w-lg items-stretch justify-around">
          {[...tabs, { href: "#menu", label: "Menu", icon: Menu, badge: otherAlerts } as Item & { primary?: boolean }].map(({ href, label, icon: Icon, badge, primary }) => {
            const active = href !== "#menu" && isActive(href);
            const inner = primary ? (
              <>
                <span className="grid h-11 w-11 place-items-center rounded-full bg-brand text-white shadow-md shadow-brand/30"><Icon className="h-6 w-6" /></span>
                <span className="sr-only">{label}</span>
              </>
            ) : (
              <>
                <span className="relative">
                  <Icon className="h-[22px] w-[22px]" />
                  {badge ? <span className="absolute -right-2.5 -top-1.5 min-w-[18px] rounded-full bg-brand px-1 text-center text-[10px] font-bold leading-[18px] text-white">{count(badge)}</span> : null}
                </span>
                <span className="text-[11px] font-semibold">{label}</span>
              </>
            );
            const cls = `flex h-16 w-full flex-col items-center justify-center gap-1 transition ${active ? "text-brand" : "text-muted active:text-ink"}`;
            return (
              <li key={href} className="flex-1">
                {href === "#menu" ? (
                  <button type="button" onClick={() => setOpen(true)} className={cls} aria-label={badge ? `Menu, ${badge} need attention` : "Menu"}>{inner}</button>
                ) : (
                  <Link href={href} aria-current={active ? "page" : undefined} className={cls}>{inner}</Link>
                )}
              </li>
            );
          })}
        </ul>
      </nav>

      {open && (
        <div className="fixed inset-0 z-50 bg-black/50 lg:hidden" onClick={() => setOpen(false)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
            className="absolute inset-y-0 left-0 flex w-[84%] max-w-80 flex-col bg-ink shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 py-2 pl-5 pr-2">
              <span className="text-sm font-bold text-white">Menu</span>
              <button type="button" onClick={() => setOpen(false)} className="grid h-11 w-11 place-items-center text-white" aria-label="Close menu">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto overscroll-contain">{nav}</div>
            <div className="pb-[env(safe-area-inset-bottom)]">{account}</div>
          </div>
        </div>
      )}
    </>
  );
}
