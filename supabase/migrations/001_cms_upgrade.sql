-- =====================================================================
-- Nagarkot Network — CMS upgrade migration (001)
--
-- Written against the LIVE database as it exists today:
--   news(id, title, category TEXT, content, image_url, is_breaking, is_featured,
--        published_at, created_at, updated_at, views, source, fb_post_id, fb_post_url)
--   categories(id, name, name_english, description, color, icon, display_order, is_active, created_at)
--   newsletter_subscribers(id, email, subscribed_at, is_active)
--
-- SAFETY
--   * Additive only: no table is dropped, truncated or recreated, and no row is deleted.
--   * Every statement is idempotent: safe to run more than once.
--   * Old columns (news.category text, fb_post_url, source) stay and are kept in sync,
--     so the old static site and the Facebook webhook keep working during the switch.
--   * The only things replaced are RLS *policies* (access rules) on the tables below,
--     because the current ones let anyone read subscriber emails.
--
-- BEFORE RUNNING: take a backup (Supabase → Database → Backups, or `supabase db dump`).
-- Run in: Supabase dashboard → SQL Editor → New query → paste → Run.
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- 0. Shared helpers
-- ---------------------------------------------------------------------
create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at = now(); return new; end $$;

-- URL slug from any text. Keeps Devanagari (letters + vowel signs), latin letters and digits.
create or replace function public.make_slug(src text) returns text
language sql immutable as $$
  select nullif(trim(both '-' from left(
    regexp_replace(lower(coalesce(src, '')), '[^a-z0-9ऀ-ॿ]+', '-', 'g'), 90)), '')
$$;

-- ---------------------------------------------------------------------
-- 1. Staff profiles and roles
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  full_name     text not null default '',
  slug          text unique,
  role          text not null default 'journalist'
                check (role in ('super_admin','admin','editor','journalist','author','social_media')),
  designation   text,
  bio           text,
  avatar_url    text,
  facebook_url  text,
  twitter_url   text,
  website_url   text,
  show_on_team  boolean not null default true,
  is_active     boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
-- An older setup may already have a smaller "profiles" table (id, full_name, role admin|editor, created_at).
-- "create table if not exists" leaves it as it is, so add whatever is missing. Existing rows and roles are kept.
alter table public.profiles add column if not exists full_name    text;
alter table public.profiles add column if not exists slug         text;
alter table public.profiles add column if not exists role         text;
alter table public.profiles add column if not exists designation  text;
alter table public.profiles add column if not exists bio          text;
alter table public.profiles add column if not exists avatar_url   text;
alter table public.profiles add column if not exists facebook_url text;
alter table public.profiles add column if not exists twitter_url  text;
alter table public.profiles add column if not exists website_url  text;
alter table public.profiles add column if not exists show_on_team boolean not null default true;
alter table public.profiles add column if not exists is_active    boolean not null default true;
alter table public.profiles add column if not exists created_at   timestamptz not null default now();
alter table public.profiles add column if not exists updated_at   timestamptz not null default now();
alter table public.profiles alter column full_name set default '';
update public.profiles set full_name = '' where full_name is null;          -- fills blanks only
alter table public.profiles alter column full_name set not null;
update public.profiles set role = 'journalist' where role is null;          -- fills blanks only
alter table public.profiles alter column role set default 'journalist';
alter table public.profiles alter column role set not null;
-- Widen the allowed roles (the old rule only allowed admin/editor; those stay valid).
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role in ('super_admin','admin','editor','journalist','author','social_media'));
create unique index if not exists profiles_slug_key on public.profiles (slug);

drop trigger if exists profiles_touch on public.profiles;
create trigger profiles_touch before update on public.profiles for each row execute function public.touch_updated_at();

create or replace function public.current_staff_role() returns text
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid() and is_active
$$;

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select public.current_staff_role() is not null
$$;

create or replace function public.has_role(variadic roles text[]) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.current_staff_role() = any (roles), false)
$$;

-- Profiles: people may edit their own public profile, but only admins change roles/active status,
-- and only a super admin can create or change admins and super admins.
create or replace function public.profiles_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare r text := public.current_staff_role();
begin
  if auth.uid() is null then return new; end if;           -- service role / SQL editor
  if r = 'super_admin' then return new; end if;
  if tg_op = 'UPDATE' and new.id = auth.uid() and r not in ('admin') then
    new.role := old.role; new.is_active := old.is_active;   -- self-edit: profile fields only
    return new;
  end if;
  if r = 'admin' then
    if new.role in ('super_admin','admin') and (tg_op = 'INSERT' or old.role is distinct from new.role or new.id <> auth.uid()) then
      raise exception 'Only a super admin can create or change administrators';
    end if;
    if tg_op = 'UPDATE' and old.role in ('super_admin','admin') and old.id <> auth.uid() then
      raise exception 'Only a super admin can change administrators';
    end if;
    if tg_op = 'UPDATE' and new.id = auth.uid() then new.role := old.role; new.is_active := old.is_active; end if;
    return new;
  end if;
  raise exception 'Not allowed';
end $$;
drop trigger if exists profiles_guard on public.profiles;
create trigger profiles_guard before insert or update on public.profiles for each row execute function public.profiles_guard();

-- ---------------------------------------------------------------------
-- 2. Categories (extend the existing table)
-- ---------------------------------------------------------------------
alter table public.categories add column if not exists slug            text;
alter table public.categories add column if not exists seo_title       text;
alter table public.categories add column if not exists seo_description text;
alter table public.categories add column if not exists image_url       text;
alter table public.categories add column if not exists show_on_home    boolean not null default true;
alter table public.categories add column if not exists updated_at      timestamptz not null default now();

update public.categories
   set slug = coalesce(public.make_slug(name_english), 'category-' || id)
 where slug is null;
create unique index if not exists categories_slug_key on public.categories (slug);
drop trigger if exists categories_touch on public.categories;
create trigger categories_touch before update on public.categories for each row execute function public.touch_updated_at();

-- The categories the brief asks for that do not exist yet (existing ones are left as they are)
insert into public.categories (name, name_english, slug, display_order, is_active)
select v.name, v.name_english, v.slug, v.ord, true
from (values
  ('राष्ट्रिय', 'National', 'national', 9),
  ('समाज', 'Society', 'society', 10),
  ('व्यापार', 'Business', 'business', 11),
  ('अन्तर्राष्ट्रिय', 'International', 'international', 12),
  ('विचार', 'Opinion', 'opinion', 13),
  ('पर्यटन', 'Tourism', 'tourism', 14),
  ('स्थानीय', 'Local News', 'local', 15)
) as v(name, name_english, slug, ord)
where not exists (select 1 from public.categories c where c.slug = v.slug or c.name = v.name);

-- ---------------------------------------------------------------------
-- 3. News (extend the existing table)
-- ---------------------------------------------------------------------
alter table public.news add column if not exists slug            text;
alter table public.news add column if not exists title_en        text;
alter table public.news add column if not exists excerpt         text;
alter table public.news add column if not exists content_format  text not null default 'text';
alter table public.news add column if not exists image_caption   text;
alter table public.news add column if not exists image_alt       text;
alter table public.news add column if not exists category_id     bigint;
alter table public.news add column if not exists author_id       uuid references public.profiles (id) on delete set null;
alter table public.news add column if not exists author_name     text;
alter table public.news add column if not exists created_by      uuid references public.profiles (id) on delete set null;
alter table public.news add column if not exists reviewed_by     uuid references public.profiles (id) on delete set null;
-- Existing rows are live articles, so the default stays 'published' (the old admin and the
-- Facebook webhook insert without a status). The new CMS always sends a status explicitly.
alter table public.news add column if not exists status          text not null default 'published';
alter table public.news add column if not exists is_editors_pick boolean not null default false;
alter table public.news add column if not exists is_exclusive    boolean not null default false;
alter table public.news add column if not exists allow_comments  boolean not null default false;
alter table public.news add column if not exists video_url       text;
alter table public.news add column if not exists gallery         jsonb not null default '[]'::jsonb;
alter table public.news add column if not exists seo_title       text;
alter table public.news add column if not exists seo_description text;
alter table public.news add column if not exists seo_keywords    text;
alter table public.news add column if not exists reading_minutes int;
alter table public.news add column if not exists submitted_at    timestamptz;
alter table public.news add column if not exists approved_at     timestamptz;
alter table public.news add column if not exists archived_at     timestamptz;
alter table public.news add column if not exists views           bigint not null default 0;
alter table public.news add column if not exists updated_at      timestamptz not null default now();

do $$ begin
  -- Replace any older, narrower status rule (e.g. draft|published) with the full workflow.
  -- Only the rule changes; every existing value (draft, published) remains valid.
  alter table public.news drop constraint if exists news_status_check;
  alter table public.news add constraint news_status_check
    check (status in ('draft','pending_review','approved','scheduled','published','archived'));
  if not exists (select 1 from pg_constraint where conname = 'news_category_id_fkey') then
    -- RESTRICT: a category that still has articles cannot be deleted by accident
    alter table public.news add constraint news_category_id_fkey
      foreign key (category_id) references public.categories (id) on delete restrict;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'news_content_format_check') then
    alter table public.news add constraint news_content_format_check check (content_format in ('text','html'));
  end if;
end $$;

-- Backfill: link existing articles to their category row by name, and give them slugs
update public.news n set category_id = c.id
  from public.categories c
 where n.category_id is null and n.category is not null and c.name = n.category;

update public.news
   set slug = coalesce(public.make_slug(title), 'news') || '-' || id
 where slug is null;

create unique index if not exists news_slug_key       on public.news (slug);
create index if not exists news_public_idx            on public.news (status, published_at desc);
create index if not exists news_category_idx          on public.news (category_id, published_at desc);
create index if not exists news_author_idx            on public.news (author_id, published_at desc);
create index if not exists news_views_idx             on public.news (views desc);
create index if not exists news_created_by_idx        on public.news (created_by);

-- Keeps old and new columns in step, so old and new code can both write articles
create or replace function public.news_sync() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.category_id is null and new.category is not null then
    select id into new.category_id from public.categories where name = new.category limit 1;
  end if;
  if new.category_id is not null then
    select name into new.category from public.categories where id = new.category_id;
  end if;
  if new.slug is null or new.slug = '' then
    new.slug := coalesce(public.make_slug(coalesce(nullif(new.title_en, ''), new.title)), 'news') || '-' || new.id;
  end if;
  if new.status in ('published','scheduled') and new.published_at is null then new.published_at := now(); end if;
  if tg_op = 'UPDATE' then
    -- a view-count bump is not an edit
    if (to_jsonb(new) - 'views' - 'updated_at') is distinct from (to_jsonb(old) - 'views' - 'updated_at') then
      new.updated_at := now();
    else
      new.updated_at := old.updated_at;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists news_sync on public.news;
create trigger news_sync before insert or update on public.news for each row execute function public.news_sync();

-- Editorial workflow rules, enforced in the database so nobody can bypass them from the browser.
create or replace function public.news_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare r text := public.current_staff_role();
begin
  if auth.uid() is null then return new; end if;          -- service role, SQL editor, webhook
  if r is null then raise exception 'Not a staff member'; end if;

  if tg_op = 'UPDATE' and (to_jsonb(new) - 'views' - 'updated_at') = (to_jsonb(old) - 'views' - 'updated_at') then
    return new;                                            -- view counter only
  end if;

  if r = 'social_media' then raise exception 'Social media managers cannot change articles'; end if;

  if tg_op = 'INSERT' then
    new.created_by := auth.uid();
    if r in ('journalist','author') then
      if new.status not in ('draft','pending_review') then
        raise exception 'Journalists can only save drafts or submit for review';
      end if;
      new.is_breaking := false; new.is_featured := false; new.is_editors_pick := false;
      new.author_id := auth.uid();
    end if;
  else
    new.created_by := old.created_by;
    if r in ('journalist','author') then
      if old.status not in ('draft','pending_review') then
        raise exception 'This article is with the editors and can no longer be changed by its writer';
      end if;
      if new.status not in ('draft','pending_review') then
        raise exception 'Journalists can only save drafts or submit for review';
      end if;
      new.is_breaking := old.is_breaking; new.is_featured := old.is_featured;
      new.is_editors_pick := old.is_editors_pick; new.author_id := old.author_id;
    end if;
  end if;

  -- workflow timestamps
  if new.status = 'pending_review' and (tg_op = 'INSERT' or old.status <> 'pending_review') then new.submitted_at := now(); end if;
  if new.status = 'approved' and (tg_op = 'INSERT' or old.status <> 'approved') then
    new.approved_at := now(); new.reviewed_by := auth.uid();
  end if;
  if new.status = 'archived' and (tg_op = 'INSERT' or old.status <> 'archived') then new.archived_at := now(); end if;
  return new;
end $$;
drop trigger if exists news_guard on public.news;
-- runs before news_sync (triggers fire in name order: news_guard < news_sync)
create trigger news_guard before insert or update on public.news for each row execute function public.news_guard();

-- ---------------------------------------------------------------------
-- 4. Tags
-- ---------------------------------------------------------------------
create table if not exists public.tags (
  id         bigint generated always as identity primary key,
  name       text not null,
  slug       text not null unique,
  created_at timestamptz not null default now()
);
create unique index if not exists tags_name_ci on public.tags (lower(name));

create table if not exists public.news_tags (
  news_id bigint not null references public.news (id) on delete cascade,
  tag_id  bigint not null references public.tags (id) on delete cascade,
  primary key (news_id, tag_id)
);
create index if not exists news_tags_tag_idx on public.news_tags (tag_id);

-- Merge duplicate tags: moves every article from `from_id` to `into_id`, then removes `from_id`.
create or replace function public.merge_tags(from_id bigint, into_id bigint) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.has_role('super_admin','admin') then raise exception 'Not allowed'; end if;
  if from_id = into_id then return; end if;
  insert into public.news_tags (news_id, tag_id)
    select news_id, into_id from public.news_tags where tag_id = from_id
  on conflict do nothing;
  delete from public.tags where id = from_id;
end $$;

-- ---------------------------------------------------------------------
-- 5. Revision history (automatic snapshot of the previous text)
-- ---------------------------------------------------------------------
create table if not exists public.news_revisions (
  id         bigint generated always as identity primary key,
  news_id    bigint not null references public.news (id) on delete cascade,
  title      text not null,
  title_en   text,
  excerpt    text,
  content    text not null,
  content_format text not null default 'text',
  edited_by  uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists news_revisions_news_idx on public.news_revisions (news_id, created_at desc);

create or replace function public.news_snapshot() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (new.title, new.title_en, new.excerpt, new.content) is not distinct from (old.title, old.title_en, old.excerpt, old.content) then
    return new;
  end if;
  -- autosave runs often: keep one snapshot per editor per 10 minutes
  if exists (select 1 from public.news_revisions
              where news_id = old.id and edited_by is not distinct from auth.uid()
                and created_at > now() - interval '10 minutes') then
    return new;
  end if;
  insert into public.news_revisions (news_id, title, title_en, excerpt, content, content_format, edited_by)
  values (old.id, old.title, old.title_en, old.excerpt, old.content, old.content_format, auth.uid());
  return new;
end $$;
drop trigger if exists news_snapshot on public.news;
create trigger news_snapshot after update on public.news for each row execute function public.news_snapshot();

-- ---------------------------------------------------------------------
-- 6. Media library (files live in the existing public "news-images" bucket)
-- ---------------------------------------------------------------------
create table if not exists public.media (
  id          bigint generated always as identity primary key,
  path        text not null unique,
  url         text not null,
  mime_type   text not null,
  size_bytes  bigint not null default 0,
  width       int,
  height      int,
  alt_text    text,
  caption     text,
  folder      text not null default 'general',
  uploaded_by uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now()
);
create index if not exists media_created_idx on public.media (created_at desc);

-- ---------------------------------------------------------------------
-- 7. Advertisements
-- ---------------------------------------------------------------------
create table if not exists public.ads (
  id          bigint generated always as identity primary key,
  placement   text not null check (placement in ('header','home_banner','sidebar','in_article','footer')),
  title       text not null,
  image_url   text not null,
  link_url    text,
  alt_text    text,
  is_active   boolean not null default true,
  starts_at   timestamptz,
  ends_at     timestamptz,
  sort_order  int not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
drop trigger if exists ads_touch on public.ads;
create trigger ads_touch before update on public.ads for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------
-- 8. Site settings (non-secret; e.g. Facebook hashtags and caption template)
-- ---------------------------------------------------------------------
create table if not exists public.site_settings (
  key        text primary key,
  value      jsonb not null,
  updated_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now()
);
insert into public.site_settings (key, value) values
  ('facebook', '{"hashtags": "#NagarkotNetwork #नगरकोटनेटवर्क", "intro": "", "default_post_type": "link"}'::jsonb)
on conflict (key) do nothing;

-- ---------------------------------------------------------------------
-- 9. Facebook connection and per-article publishing records
--    Tokens are encrypted by the app (AES-256-GCM) before they are stored, and these tables
--    have RLS on with NO policies: only the server (service role) can read or write them.
-- ---------------------------------------------------------------------
create table if not exists public.facebook_connections (
  id                    bigint generated always as identity primary key,
  page_id               text not null,
  page_name             text not null,
  page_picture_url      text,
  fb_user_id            text,
  fb_user_name          text,
  page_token_encrypted  text not null,
  granted_scopes        text[] not null default '{}',
  status                text not null default 'connected' check (status in ('connected','invalid','disconnected')),
  is_active             boolean not null default true,
  connected_by          uuid references public.profiles (id) on delete set null,
  connected_at          timestamptz not null default now(),
  last_checked_at       timestamptz,
  last_published_at     timestamptz,
  last_error            text
);
create unique index if not exists facebook_one_active on public.facebook_connections (is_active) where is_active;

create table if not exists public.facebook_oauth_pending (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references public.profiles (id) on delete cascade,
  fb_user_id       text,
  fb_user_name     text,
  pages_encrypted  text not null,   -- encrypted JSON list of {id,name,picture,token,tasks}
  granted_scopes   text[] not null default '{}',
  created_at       timestamptz not null default now(),
  expires_at       timestamptz not null default now() + interval '15 minutes'
);

create table if not exists public.facebook_publications (
  id              bigint generated always as identity primary key,
  news_id         bigint not null unique references public.news (id) on delete cascade,
  status          text not null default 'pending' check (status in ('pending','publishing','published','failed')),
  post_type       text not null default 'link' check (post_type in ('link','photo')),
  message         text not null default '',
  share_after     timestamptz,          -- "later": the cron job shares it once this time has passed
  fb_post_id      text,
  fb_post_url     text,
  attempts        int not null default 0,
  last_attempt_at timestamptz,
  last_error      text,
  requested_by    uuid references public.profiles (id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
drop trigger if exists facebook_publications_touch on public.facebook_publications;
create trigger facebook_publications_touch before update on public.facebook_publications for each row execute function public.touch_updated_at();

-- Old rows that the previous system already shared
insert into public.facebook_publications (news_id, status, fb_post_id, fb_post_url, message)
select id, 'published', fb_post_id, fb_post_url, '' from public.news
 where fb_post_id is not null and source is distinct from 'facebook'
on conflict (news_id) do nothing;

-- ---------------------------------------------------------------------
-- 10. Activity log
-- ---------------------------------------------------------------------
create table if not exists public.activity_log (
  id          bigint generated always as identity primary key,
  actor_id    uuid references public.profiles (id) on delete set null,
  action      text not null,
  entity_type text not null,
  entity_id   text,
  summary     text,
  created_at  timestamptz not null default now()
);
create index if not exists activity_log_created_idx on public.activity_log (created_at desc);

create or replace function public.log_activity(p_action text, p_entity_type text, p_entity_id text, p_summary text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_staff() then return; end if;
  insert into public.activity_log (actor_id, action, entity_type, entity_id, summary)
  values (auth.uid(), left(p_action, 60), left(p_entity_type, 40), left(p_entity_id, 60), left(p_summary, 300));
end $$;

create or replace function public.news_activity() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return null; end if;
  if tg_op = 'INSERT' then
    insert into public.activity_log (actor_id, action, entity_type, entity_id, summary)
    values (auth.uid(), 'created:' || new.status, 'news', new.id::text, left(new.title, 300));
  elsif tg_op = 'DELETE' then
    insert into public.activity_log (actor_id, action, entity_type, entity_id, summary)
    values (auth.uid(), 'deleted', 'news', old.id::text, left(old.title, 300));
  elsif old.status is distinct from new.status then
    insert into public.activity_log (actor_id, action, entity_type, entity_id, summary)
    values (auth.uid(), 'status:' || new.status, 'news', new.id::text, left(new.title, 300));
  end if;
  return null;
end $$;
drop trigger if exists news_activity on public.news;
create trigger news_activity after insert or update or delete on public.news for each row execute function public.news_activity();

-- ---------------------------------------------------------------------
-- 11. Privacy-conscious analytics: daily totals only, no IPs, no cookies, no user IDs
-- ---------------------------------------------------------------------
create table if not exists public.news_views_daily (
  news_id bigint not null references public.news (id) on delete cascade,
  day     date not null,
  views   int not null default 0,
  primary key (news_id, day)
);
create index if not exists news_views_daily_day_idx on public.news_views_daily (day);

create table if not exists public.search_queries_daily (
  query text not null,
  day   date not null,
  count int not null default 0,
  primary key (query, day)
);

create or replace function public.increment_views(news_id bigint) returns void
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare ok boolean;
begin
  -- the parameter keeps the name `news_id` because the old site calls increment_views({ news_id })
  update public.news set views = coalesce(views, 0) + 1
   where id = increment_views.news_id and status in ('published','scheduled') and published_at <= now()
  returning true into ok;
  if ok then
    insert into public.news_views_daily (news_id, day, views)
    values (increment_views.news_id, (now() at time zone 'Asia/Kathmandu')::date, 1)
    on conflict (news_id, day) do update set views = news_views_daily.views + 1;
  end if;
end $$;
revoke all on function public.increment_views(bigint) from public;
grant execute on function public.increment_views(bigint) to anon, authenticated;

create or replace function public.log_search(q text) returns void
language plpgsql security definer set search_path = public as $$
declare t text := left(lower(regexp_replace(trim(coalesce(q, '')), '\s+', ' ', 'g')), 80);
begin
  if length(t) < 2 then return; end if;
  -- ignore things that look like emails or phone numbers, so no personal data is stored
  if t ~ '@' or t ~ '\d{7,}' then return; end if;
  insert into public.search_queries_daily (query, day, count)
  values (t, (now() at time zone 'Asia/Kathmandu')::date, 1)
  on conflict (query, day) do update set count = search_queries_daily.count + 1;
end $$;
revoke all on function public.log_search(text) from public;
grant execute on function public.log_search(text) to anon, authenticated;

-- ---------------------------------------------------------------------
-- 12. Public read helpers (only ever return live articles)
-- ---------------------------------------------------------------------
-- Search across Nepali/English headline, summary, body, category, tags and author.
create or replace function public.search_news(q text) returns setof public.news
language sql stable security invoker set search_path = public as $$
  with t as (select '%' || replace(replace(replace(trim(q), '\', '\\'), '%', '\%'), '_', '\_') || '%' as p)
  select n.* from public.news n, t
   where n.status in ('published','scheduled') and n.published_at <= now()
     and length(trim(q)) >= 2
     and (   n.title ilike t.p or n.title_en ilike t.p or n.excerpt ilike t.p or n.content ilike t.p
          or n.author_name ilike t.p or n.category ilike t.p
          or exists (select 1 from public.news_tags nt join public.tags g on g.id = nt.tag_id
                      where nt.news_id = n.id and g.name ilike t.p)
          or exists (select 1 from public.profiles p where p.id = n.author_id and p.full_name ilike t.p))
$$;
grant execute on function public.search_news(text) to anon, authenticated;

-- Trending: most views in the last `days` days (from the daily totals)
create or replace function public.trending_news(days int default 2) returns setof public.news
language sql stable security definer set search_path = public as $$
  select n.* from public.news n
  join (select news_id, sum(views) v from public.news_views_daily
         where day >= (now() at time zone 'Asia/Kathmandu')::date - greatest(days, 1)
         group by news_id) d on d.news_id = n.id
  where n.status in ('published','scheduled') and n.published_at <= now()
  order by d.v desc
$$;
grant execute on function public.trending_news(int) to anon, authenticated;

-- Admin analytics (staff only)
create or replace function public.analytics_daily(since date)
returns table (day date, views bigint, published bigint)
language sql stable security definer set search_path = public as $$
  with days as (select generate_series(since, (now() at time zone 'Asia/Kathmandu')::date, '1 day')::date d)
  select d.d,
         coalesce((select sum(v.views) from public.news_views_daily v where v.day = d.d), 0)::bigint,
         coalesce((select count(*) from public.news n where n.status in ('published','scheduled')
                    and (n.published_at at time zone 'Asia/Kathmandu')::date = d.d), 0)::bigint
    from days d
   where public.is_staff()
   order by d.d
$$;

create or replace function public.analytics_monthly(months int default 12)
returns table (month date, views bigint, published bigint)
language sql stable security definer set search_path = public as $$
  with m as (select generate_series(date_trunc('month', now() at time zone 'Asia/Kathmandu') - make_interval(months => greatest(months,1) - 1),
                                    date_trunc('month', now() at time zone 'Asia/Kathmandu'), '1 month')::date d)
  select m.d,
         coalesce((select sum(v.views) from public.news_views_daily v where date_trunc('month', v.day) = m.d), 0)::bigint,
         coalesce((select count(*) from public.news n where n.status in ('published','scheduled')
                    and date_trunc('month', n.published_at at time zone 'Asia/Kathmandu') = m.d), 0)::bigint
    from m
   where public.is_staff()
   order by m.d
$$;

create or replace function public.analytics_categories(since date)
returns table (category_id bigint, name text, articles bigint, views bigint)
language sql stable security definer set search_path = public as $$
  select c.id, c.name,
         (select count(*) from public.news n where n.category_id = c.id and n.status in ('published','scheduled'))::bigint,
         coalesce((select sum(v.views) from public.news_views_daily v join public.news n on n.id = v.news_id
                    where n.category_id = c.id and v.day >= since), 0)::bigint
    from public.categories c
   where public.is_staff()
   order by 4 desc, 3 desc
$$;

create or replace function public.analytics_authors(since date)
returns table (author text, articles bigint, views bigint)
language sql stable security definer set search_path = public as $$
  select coalesce(p.full_name, n.author_name, '—') as author,
         count(distinct n.id)::bigint,
         coalesce(sum(v.views), 0)::bigint
    from public.news n
    left join public.profiles p on p.id = n.author_id
    left join public.news_views_daily v on v.news_id = n.id and v.day >= since
   where public.is_staff() and n.status in ('published','scheduled') and n.published_at >= since
   group by 1
   order by 2 desc
   limit 20
$$;

create or replace function public.analytics_searches(since date)
returns table (query text, total bigint)
language sql stable security definer set search_path = public as $$
  select query, sum(count)::bigint from public.search_queries_daily
   where public.is_staff() and day >= since group by query order by 2 desc limit 20
$$;

-- Server-side scheduled publishing: called by the cron route (service role).
-- Articles already become visible at their time through the read rules above; this just tidies the status.
create or replace function public.publish_due_articles() returns setof bigint
language sql security definer set search_path = public as $$
  update public.news set status = 'published'
   where status = 'scheduled' and published_at <= now()
  returning id
$$;
revoke all on function public.publish_due_articles() from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 13. Row Level Security
-- ---------------------------------------------------------------------
alter table public.profiles               enable row level security;
alter table public.categories             enable row level security;
alter table public.news                   enable row level security;
alter table public.newsletter_subscribers enable row level security;
alter table public.tags                   enable row level security;
alter table public.news_tags              enable row level security;
alter table public.news_revisions         enable row level security;
alter table public.media                  enable row level security;
alter table public.ads                    enable row level security;
alter table public.site_settings          enable row level security;
alter table public.facebook_connections   enable row level security;
alter table public.facebook_oauth_pending enable row level security;
alter table public.facebook_publications  enable row level security;
alter table public.activity_log           enable row level security;
alter table public.news_views_daily       enable row level security;
alter table public.search_queries_daily   enable row level security;

-- Replace the policies on these tables with the ones below (re-runnable)
do $$
declare r record;
begin
  for r in select policyname, tablename from pg_policies
           where schemaname = 'public' and tablename in (
             'profiles','categories','news','newsletter_subscribers','tags','news_tags','news_revisions',
             'media','ads','site_settings','facebook_connections','facebook_oauth_pending',
             'facebook_publications','activity_log','news_views_daily','search_queries_daily')
  loop
    execute format('drop policy %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;

-- profiles: the public sees team members (author pages); staff see everyone; admins manage
create policy "profiles: public team"  on public.profiles for select to anon, authenticated using (is_active and show_on_team);
create policy "profiles: staff read"   on public.profiles for select to authenticated using (public.is_staff());
create policy "profiles: self update"  on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy "profiles: admin manage" on public.profiles for all to authenticated
  using (public.has_role('super_admin','admin')) with check (public.has_role('super_admin','admin'));

-- categories
create policy "categories: public read" on public.categories for select to anon, authenticated using (true);
create policy "categories: admin write" on public.categories for all to authenticated
  using (public.has_role('super_admin','admin')) with check (public.has_role('super_admin','admin'));

-- news
create policy "news: public live" on public.news for select to anon, authenticated
  using (status in ('published','scheduled') and published_at <= now());
create policy "news: editors read" on public.news for select to authenticated
  using (public.has_role('super_admin','admin','editor','social_media'));
create policy "news: writers read own" on public.news for select to authenticated
  using (public.has_role('journalist','author') and (created_by = auth.uid() or author_id = auth.uid()));
create policy "news: staff insert" on public.news for insert to authenticated
  with check (public.has_role('super_admin','admin','editor','journalist','author'));
create policy "news: editors update" on public.news for update to authenticated
  using (public.has_role('super_admin','admin','editor')) with check (public.has_role('super_admin','admin','editor'));
create policy "news: writers update own" on public.news for update to authenticated
  using (public.has_role('journalist','author') and (created_by = auth.uid() or author_id = auth.uid()))
  with check (public.has_role('journalist','author') and (created_by = auth.uid() or author_id = auth.uid()));
create policy "news: admin delete" on public.news for delete to authenticated using (public.has_role('super_admin','admin'));

-- newsletter: visitors may only add a valid email; only staff can see the list
create policy "newsletter: public signup" on public.newsletter_subscribers for insert to anon, authenticated
  with check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and length(email) <= 254);
create policy "newsletter: staff read"   on public.newsletter_subscribers for select to authenticated
  using (public.has_role('super_admin','admin','editor'));
create policy "newsletter: admin manage" on public.newsletter_subscribers for delete to authenticated
  using (public.has_role('super_admin','admin'));

-- tags
create policy "tags: public read"   on public.tags for select to anon, authenticated using (true);
create policy "tags: writers add"   on public.tags for insert to authenticated
  with check (public.has_role('super_admin','admin','editor','journalist','author'));
create policy "tags: admin manage"  on public.tags for all to authenticated
  using (public.has_role('super_admin','admin')) with check (public.has_role('super_admin','admin'));
create policy "news_tags: public read" on public.news_tags for select to anon, authenticated using (true);
create policy "news_tags: writers manage" on public.news_tags for all to authenticated
  using (public.has_role('super_admin','admin','editor','journalist','author')
         and exists (select 1 from public.news n where n.id = news_id))   -- visible to this writer = they may tag it
  with check (public.has_role('super_admin','admin','editor','journalist','author')
              and exists (select 1 from public.news n where n.id = news_id));

-- revisions: readable by whoever can read the article; written only by the trigger
create policy "revisions: staff read" on public.news_revisions for select to authenticated
  using (public.is_staff() and exists (select 1 from public.news n where n.id = news_id));

-- media
create policy "media: staff read"   on public.media for select to authenticated using (public.is_staff());
create policy "media: staff upload" on public.media for insert to authenticated
  with check (public.has_role('super_admin','admin','editor','journalist','author') and uploaded_by = auth.uid());
create policy "media: edit own or admin" on public.media for update to authenticated
  using (uploaded_by = auth.uid() or public.has_role('super_admin','admin','editor'))
  with check (uploaded_by = auth.uid() or public.has_role('super_admin','admin','editor'));
create policy "media: delete own or admin" on public.media for delete to authenticated
  using (uploaded_by = auth.uid() or public.has_role('super_admin','admin'));

-- ads
create policy "ads: public active" on public.ads for select to anon, authenticated
  using (is_active and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at > now()));
create policy "ads: admin manage" on public.ads for all to authenticated
  using (public.has_role('super_admin','admin')) with check (public.has_role('super_admin','admin'));

-- settings
create policy "settings: staff read"   on public.site_settings for select to authenticated using (public.is_staff());
create policy "settings: admin write"  on public.site_settings for all to authenticated
  using (public.has_role('super_admin','admin')) with check (public.has_role('super_admin','admin'));

-- facebook_connections + facebook_oauth_pending: NO policies on purpose (server only).
-- facebook_publications: staff can read status; all writes go through the server.
create policy "fb publications: staff read" on public.facebook_publications for select to authenticated using (public.is_staff());

-- activity log: admins see everything; others see their own
create policy "activity: admin read" on public.activity_log for select to authenticated using (public.has_role('super_admin','admin'));
create policy "activity: own read"   on public.activity_log for select to authenticated using (actor_id = auth.uid());

-- analytics tables: staff read (writes only via the functions above)
create policy "views: staff read"    on public.news_views_daily     for select to authenticated using (public.is_staff());
create policy "searches: staff read" on public.search_queries_daily for select to authenticated using (public.is_staff());

-- ---------------------------------------------------------------------
-- 14. Storage: the existing public "news-images" bucket. Images only, 5 MB max.
--     (Article images are public by nature. Do not upload private documents.)
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('news-images', 'news-images', true, 5242880, array['image/jpeg','image/png','image/webp','image/gif','image/avif'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "news-images: staff upload" on storage.objects;
drop policy if exists "news-images: staff update" on storage.objects;
drop policy if exists "news-images: staff delete" on storage.objects;
create policy "news-images: staff upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'news-images' and public.has_role('super_admin','admin','editor','journalist','author'));
create policy "news-images: staff update" on storage.objects for update to authenticated
  using (bucket_id = 'news-images' and public.has_role('super_admin','admin','editor'));
create policy "news-images: staff delete" on storage.objects for delete to authenticated
  using (bucket_id = 'news-images' and public.has_role('super_admin','admin','editor'));

commit;

-- =====================================================================
-- AFTER RUNNING
-- 1) Make yourself the first super admin (use YOUR login email):
--
--    insert into public.profiles (id, full_name, slug, role)
--    select id, 'Your Name', 'your-name', 'super_admin' from auth.users where email = 'you@example.com'
--    on conflict (id) do update set role = 'super_admin', is_active = true;
--
-- 2) Authentication → Sign In / Providers → Email → turn OFF "Allow new users to sign up".
-- 3) Storage → Policies: if older policies on "news-images" allow ANY logged-in user to upload,
--    remove them; the three "news-images: staff …" policies above replace them.
-- =====================================================================
