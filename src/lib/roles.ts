// Role-based permissions. The UI uses these to hide what you can't do; the database (RLS + triggers in
// supabase/migrations/001_cms_upgrade.sql) and every server action enforce the same rules.

export const ROLES = ["super_admin", "admin", "editor", "journalist", "author", "social_media"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABEL: Record<Role, string> = {
  super_admin: "Super Admin",
  admin: "Administrator",
  editor: "Editor",
  journalist: "Journalist / Reporter",
  author: "Author",
  social_media: "Social Media Manager",
};

export type Permission =
  | "news.create"
  | "news.view_all"         // see every article in the admin list (not just your own)
  | "news.edit_any"
  | "news.approve"
  | "news.publish"
  | "news.delete"
  | "news.flags"            // breaking / featured / editor's pick / exclusive
  | "categories.manage"
  | "tags.manage"
  | "media.upload"
  | "media.manage_all"
  | "ads.manage"
  | "users.manage"
  | "users.manage_admins"
  | "settings.manage"
  | "integrations.manage"   // connect / disconnect the Facebook Page
  | "facebook.publish"
  | "analytics.view"
  | "activity.view_all"
  | "subscribers.view"
  | "newsletter.send"
  | "comments.moderate"
  | "messages.view";

const ALL: Permission[] = [
  "news.create", "news.view_all", "news.edit_any", "news.approve", "news.publish", "news.delete", "news.flags",
  "categories.manage", "tags.manage", "media.upload", "media.manage_all", "ads.manage",
  "users.manage", "users.manage_admins", "settings.manage", "integrations.manage",
  "facebook.publish", "analytics.view", "activity.view_all", "subscribers.view", "newsletter.send",
  "comments.moderate", "messages.view",
];

const P: Record<Role, Permission[]> = {
  super_admin: ALL,
  admin: ALL.filter((p) => p !== "users.manage_admins" && p !== "integrations.manage"),
  editor: [
    "news.create", "news.view_all", "news.edit_any", "news.approve", "news.publish", "news.flags",
    "media.upload", "facebook.publish", "analytics.view", "subscribers.view", "comments.moderate", "messages.view",
  ],
  journalist: ["news.create", "media.upload"],
  author: ["news.create", "media.upload"],
  // Sees published articles and manages Facebook sharing; cannot change editorial content.
  social_media: ["news.view_all", "facebook.publish", "analytics.view"],
};

export const can = (role: Role | null | undefined, perm: Permission) => Boolean(role && P[role]?.includes(perm));
export const permissionsOf = (role: Role) => [...P[role]];

/** Roles a given role may assign to others */
export function assignableRoles(role: Role): Role[] {
  if (role === "super_admin") return [...ROLES];
  if (role === "admin") return ["editor", "journalist", "author", "social_media"];
  return [];
}

export const STATUSES = ["draft", "pending_review", "approved", "scheduled", "published", "archived"] as const;
export type NewsStatus = (typeof STATUSES)[number];

export const STATUS_LABEL: Record<NewsStatus, string> = {
  draft: "Draft",
  pending_review: "Pending review",
  approved: "Approved",
  scheduled: "Scheduled",
  published: "Published",
  archived: "Archived",
};

export const STATUS_STYLE: Record<NewsStatus, string> = {
  draft: "bg-slate-100 text-slate-700",
  pending_review: "bg-amber-100 text-amber-800",
  approved: "bg-sky-100 text-sky-800",
  scheduled: "bg-violet-100 text-violet-800",
  published: "bg-emerald-100 text-emerald-800",
  archived: "bg-zinc-200 text-zinc-600",
};

/** Statuses a role may move an article into (mirrors the news_guard trigger) */
export function allowedStatuses(role: Role): NewsStatus[] {
  if (role === "journalist" || role === "author") return ["draft", "pending_review"];
  if (can(role, "news.publish")) return [...STATUSES];
  return [];
}
