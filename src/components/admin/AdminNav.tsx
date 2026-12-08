"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  BarChart3, FileText, FolderTree, Image as ImageIcon, LayoutDashboard, Mail, Megaphone, Menu, MessageSquare, PenSquare,
  Settings, Share2, Tags, Users, X, Inbox, History, UserCircle,
} from "lucide-react";
import type { Permission } from "@/lib/roles";

type Item = { href: string; label: string; icon: React.ComponentType<{ className?: string }>; perm?: Permission; badge?: number };

export function AdminNav({ perms, badges }: { perms: Permission[]; badges: { review: number; comments: number; messages: number; fbFailed: number } }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [lastPath, setLastPath] = useState(path);
  if (path !== lastPath) {
    setLastPath(path);
    setOpen(false);
  }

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
                    className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${isActive(href) ? "bg-white/12 text-white" : "text-white/70 hover:bg-white/6 hover:text-white"}`}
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

  return (
    <>
      <div className="hidden flex-1 overflow-y-auto lg:block">{nav}</div>
      <button type="button" onClick={() => setOpen(true)} className="grid h-10 w-10 place-items-center text-white lg:hidden" aria-label="Open menu">
        <Menu className="h-5 w-5" />
      </button>
      {open && (
        <div className="fixed inset-0 z-50 bg-black/50 lg:hidden" onClick={() => setOpen(false)}>
          <div className="absolute inset-y-0 left-0 w-72 overflow-y-auto bg-ink" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-end p-2">
              <button type="button" onClick={() => setOpen(false)} className="grid h-10 w-10 place-items-center text-white" aria-label="Close menu">
                <X className="h-5 w-5" />
              </button>
            </div>
            {nav}
          </div>
        </div>
      )}
    </>
  );
}
