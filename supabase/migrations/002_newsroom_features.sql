-- =====================================================================
-- Nagarkot Network — migration 002: newsroom features + production safety fixes
--
-- Run AFTER 001_cms_upgrade.sql. Same rules as 001:
--   * Additive only. Nothing is dropped, truncated or recreated; no article, admin or subscriber row is deleted.
--   * Idempotent: safe to run more than once.
--   * Take a backup first (Supabase → Database → Backups).
-- Run in: Supabase dashboard → SQL Editor → New query → paste → Run.
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- 1. Legacy articles with no publish time would disappear from the public site under the new
--    read rule (published_at <= now()). Give them their creation time. Changes no other column.
-- ---------------------------------------------------------------------
update public.news
   set published_at = coalesce(created_at, now())
 where published_at is null and status in ('published', 'scheduled');

-- ---------------------------------------------------------------------
-- 2. Facebook echo guard.
--    The live Supabase "facebook-webhook" function copies every new Page post into `news`.
--    When this site shares an article to the Page, Facebook would echo that post back and the
--    webhook would create a duplicate article. This trigger silently skips such echoes:
--      * posts whose Facebook id is already known (shared from here, or already imported), and
--      * posts whose text links to one of this site's own articles (catches the race where the
--        webhook arrives before the share's post id has been saved).
--    Ordinary Page posts written directly on Facebook are imported exactly as before.
-- ---------------------------------------------------------------------
insert into public.site_settings (key, value)
values ('site', '{"host": "nagarkotnetwork.com"}'::jsonb)
on conflict (key) do nothing;

create or replace function public.news_facebook_echo_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare host text;
begin
  if new.source is distinct from 'facebook' then return new; end if;
  if new.fb_post_id is not null and (
       exists (select 1 from public.facebook_publications p where p.fb_post_id = new.fb_post_id)
    or exists (select 1 from public.news n where n.fb_post_id = new.fb_post_id)) then
    return null;
  end if;
  select lower(value ->> 'host') into host from public.site_settings where key = 'site';
  if host is not null and host <> ''
     and position(host || '/news/' in lower(coalesce(new.content, ''))) > 0 then
    return null;
  end if;
  return new;
end $$;
drop trigger if exists news_facebook_echo_guard on public.news;
-- BEFORE INSERT triggers run in name order: news_facebook_echo_guard runs first.
create trigger news_facebook_echo_guard before insert on public.news
  for each row execute function public.news_facebook_echo_guard();

-- Facebook bookkeeping columns are not editorial edits: don't bump updated_at for them.
create or replace function public.news_sync() returns trigger
language plpgsql security definer set search_path = public as $$
declare ignore text[] := array['views', 'updated_at', 'fb_post_id', 'fb_post_url'];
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
    if (to_jsonb(new) - ignore) is distinct from (to_jsonb(old) - ignore) then
      new.updated_at := now();
    else
      new.updated_at := old.updated_at;
    end if;
  end if;
  return new;
end $$;

-- ---------------------------------------------------------------------
-- 3. Old slugs keep working: when an article's slug changes, the old one redirects.
-- ---------------------------------------------------------------------
create table if not exists public.news_slug_history (
  old_slug   text primary key,
  news_id    bigint not null references public.news (id) on delete cascade,
  created_at timestamptz not null default now()
);

create or replace function public.news_slug_track() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.slug is not null and old.slug is distinct from new.slug then
    insert into public.news_slug_history (old_slug, news_id) values (old.slug, new.id)
    on conflict (old_slug) do update set news_id = excluded.news_id;
  end if;
  delete from public.news_slug_history where old_slug = new.slug;
  return null;
end $$;
drop trigger if exists news_slug_track on public.news;
create trigger news_slug_track after update of slug on public.news
  for each row execute function public.news_slug_track();

-- Returns the current slug for an old one, only if that article is live.
create or replace function public.resolve_old_slug(s text) returns text
language sql stable security definer set search_path = public as $$
  select n.slug from public.news_slug_history h join public.news n on n.id = h.news_id
   where h.old_slug = s and n.status in ('published','scheduled') and n.published_at <= now()
$$;
revoke all on function public.resolve_old_slug(text) from public;
grant execute on function public.resolve_old_slug(text) to anon, authenticated;

-- ---------------------------------------------------------------------
-- 4. Rate limiting for public forms (used only inside the functions below)
-- ---------------------------------------------------------------------
create table if not exists public.rate_limits (
  key          text primary key,
  window_start timestamptz not null default now(),
  hits         int not null default 0
);

create or replace function public.rate_limit_hit(p_key text, p_max int, p_window interval) returns boolean
language plpgsql security definer set search_path = public as $$
declare h int;
begin
  insert into public.rate_limits as r (key, window_start, hits) values (p_key, now(), 1)
  on conflict (key) do update
     set hits = case when r.window_start < now() - p_window then 1 else r.hits + 1 end,
         window_start = case when r.window_start < now() - p_window then now() else r.window_start end
  returning hits into h;
  -- occasional cleanup of old keys
  if random() < 0.01 then delete from public.rate_limits where window_start < now() - interval '1 day'; end if;
  return h <= p_max;
end $$;
revoke all on function public.rate_limit_hit(text, int, interval) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 5. Reader comments (moderated). Visitors never write to the table directly: the website's
--    server calls submit_comment() with the service role after its own checks.
-- ---------------------------------------------------------------------
create table if not exists public.comments (
  id           bigint generated always as identity primary key,
  news_id      bigint not null references public.news (id) on delete cascade,
  author_name  text not null check (char_length(author_name) between 2 and 80),
  body         text not null check (char_length(body) between 2 and 2000),
  status       text not null default 'pending' check (status in ('pending','approved','rejected','spam')),
  ip_hash      text,
  moderated_by uuid references public.profiles (id) on delete set null,
  moderated_at timestamptz,
  created_at   timestamptz not null default now()
);
create index if not exists comments_news_idx   on public.comments (news_id, status, created_at);
create index if not exists comments_status_idx on public.comments (status, created_at desc);

create or replace function public.submit_comment(p_news_id bigint, p_name text, p_body text, p_ip_hash text)
returns text language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.news where id = p_news_id and allow_comments
                   and status in ('published','scheduled') and published_at <= now()) then
    return 'closed';
  end if;
  if not public.rate_limit_hit('comment:' || coalesce(p_ip_hash, '-'), 3, interval '10 minutes') then
    return 'rate_limited';
  end if;
  insert into public.comments (news_id, author_name, body, ip_hash)
  values (p_news_id, left(trim(p_name), 80), left(trim(p_body), 2000), p_ip_hash);
  return 'ok';
end $$;
revoke all on function public.submit_comment(bigint, text, text, text) from public, anon, authenticated;
grant execute on function public.submit_comment(bigint, text, text, text) to service_role;

-- ---------------------------------------------------------------------
-- 6. Contact messages
-- ---------------------------------------------------------------------
create table if not exists public.contact_messages (
  id         bigint generated always as identity primary key,
  name       text not null check (char_length(name) between 2 and 100),
  email      text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 254),
  phone      text check (phone is null or char_length(phone) <= 30),
  subject    text not null check (char_length(subject) between 2 and 200),
  message    text not null check (char_length(message) between 5 and 5000),
  status     text not null default 'new' check (status in ('new','read','archived')),
  ip_hash    text,
  created_at timestamptz not null default now()
);
create index if not exists contact_messages_created_idx on public.contact_messages (status, created_at desc);

create or replace function public.submit_contact(p_name text, p_email text, p_phone text, p_subject text, p_message text, p_ip_hash text)
returns text language plpgsql security definer set search_path = public as $$
begin
  if not public.rate_limit_hit('contact:' || coalesce(p_ip_hash, '-'), 3, interval '1 hour') then
    return 'rate_limited';
  end if;
  insert into public.contact_messages (name, email, phone, subject, message, ip_hash)
  values (trim(p_name), lower(trim(p_email)), nullif(trim(coalesce(p_phone, '')), ''), trim(p_subject), trim(p_message), p_ip_hash);
  return 'ok';
end $$;
revoke all on function public.submit_contact(text, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.submit_contact(text, text, text, text, text, text) to service_role;

-- ---------------------------------------------------------------------
-- 7. Advertisements: category-page placement, impression and click counts
-- ---------------------------------------------------------------------
alter table public.ads add column if not exists impressions bigint not null default 0;
alter table public.ads add column if not exists clicks      bigint not null default 0;
alter table public.ads drop constraint if exists ads_placement_check;
alter table public.ads add constraint ads_placement_check
  check (placement in ('header','home_banner','sidebar','category','in_article','footer'));

create or replace function public.ad_event(p_id bigint, p_kind text) returns void
language sql security definer set search_path = public as $$
  update public.ads
     set impressions = impressions + case when p_kind = 'view'  then 1 else 0 end,
         clicks      = clicks      + case when p_kind = 'click' then 1 else 0 end
   where id = p_id and is_active
     and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at > now())
$$;
revoke all on function public.ad_event(bigint, text) from public;
grant execute on function public.ad_event(bigint, text) to anon, authenticated;

-- ---------------------------------------------------------------------
-- 8. Newsletter: unsubscribe links and a log of sent issues
-- ---------------------------------------------------------------------
alter table public.newsletter_subscribers add column if not exists unsubscribe_token uuid not null default gen_random_uuid();
alter table public.newsletter_subscribers add column if not exists unsubscribed_at   timestamptz;
create unique index if not exists newsletter_unsubscribe_token_key on public.newsletter_subscribers (unsubscribe_token);

-- One row per email (case-insensitive) — only if the existing data has no duplicates, so this never fails.
do $$ begin
  if not exists (select lower(email) from public.newsletter_subscribers group by lower(email) having count(*) > 1) then
    create unique index if not exists newsletter_email_ci on public.newsletter_subscribers (lower(email));
  end if;
end $$;

create or replace function public.newsletter_unsubscribe(p_token uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare ok boolean;
begin
  update public.newsletter_subscribers set is_active = false, unsubscribed_at = now()
   where unsubscribe_token = p_token returning true into ok;
  return coalesce(ok, false);
end $$;
revoke all on function public.newsletter_unsubscribe(uuid) from public;
grant execute on function public.newsletter_unsubscribe(uuid) to anon, authenticated;

create table if not exists public.newsletter_issues (
  id         bigint generated always as identity primary key,
  subject    text not null,
  news_ids   bigint[] not null default '{}',
  recipients int not null default 0,
  sent       int not null default 0,
  failed     int not null default 0,
  sent_by    uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 9. Facebook publication extras (what exactly was posted)
-- ---------------------------------------------------------------------
alter table public.facebook_publications add column if not exists link_url  text;
alter table public.facebook_publications add column if not exists image_url text;
create index if not exists facebook_publications_due_idx on public.facebook_publications (status, share_after);
create index if not exists facebook_publications_post_idx on public.facebook_publications (fb_post_id);

-- ---------------------------------------------------------------------
-- 10. Analytics helpers are for staff only
-- ---------------------------------------------------------------------
revoke all on function public.analytics_daily(date)      from anon;
revoke all on function public.analytics_monthly(int)     from anon;
revoke all on function public.analytics_categories(date) from anon;
revoke all on function public.analytics_authors(date)    from anon;
revoke all on function public.analytics_searches(date)   from anon;

create or replace function public.analytics_facebook(since date)
returns table (status text, total bigint)
language sql stable security definer set search_path = public as $$
  select status, count(*)::bigint from public.facebook_publications
   where public.is_staff() and coalesce(last_attempt_at, created_at) >= since
   group by status
$$;
revoke all on function public.analytics_facebook(date) from anon;

-- ---------------------------------------------------------------------
-- 11. Row Level Security for the new tables
-- ---------------------------------------------------------------------
alter table public.news_slug_history enable row level security;
alter table public.rate_limits       enable row level security;   -- no policies: functions only
alter table public.comments          enable row level security;
alter table public.contact_messages  enable row level security;
alter table public.newsletter_issues enable row level security;

drop policy if exists "slug history: staff read" on public.news_slug_history;
create policy "slug history: staff read" on public.news_slug_history for select to authenticated using (public.is_staff());

drop policy if exists "comments: public approved" on public.comments;
drop policy if exists "comments: staff read"      on public.comments;
drop policy if exists "comments: moderate"        on public.comments;
drop policy if exists "comments: admin delete"    on public.comments;
create policy "comments: public approved" on public.comments for select to anon, authenticated
  using (status = 'approved' and exists (select 1 from public.news n where n.id = news_id and n.allow_comments
                                           and n.status in ('published','scheduled') and n.published_at <= now()));
create policy "comments: staff read" on public.comments for select to authenticated
  using (public.has_role('super_admin','admin','editor'));
create policy "comments: moderate" on public.comments for update to authenticated
  using (public.has_role('super_admin','admin','editor')) with check (public.has_role('super_admin','admin','editor'));
create policy "comments: admin delete" on public.comments for delete to authenticated
  using (public.has_role('super_admin','admin'));

drop policy if exists "contact: staff read"   on public.contact_messages;
drop policy if exists "contact: staff update" on public.contact_messages;
drop policy if exists "contact: admin delete" on public.contact_messages;
create policy "contact: staff read"   on public.contact_messages for select to authenticated using (public.has_role('super_admin','admin','editor'));
create policy "contact: staff update" on public.contact_messages for update to authenticated
  using (public.has_role('super_admin','admin','editor')) with check (public.has_role('super_admin','admin','editor'));
create policy "contact: admin delete" on public.contact_messages for delete to authenticated using (public.has_role('super_admin','admin'));

drop policy if exists "newsletter issues: staff read" on public.newsletter_issues;
create policy "newsletter issues: staff read" on public.newsletter_issues for select to authenticated using (public.has_role('super_admin','admin','editor'));

-- Subscribers: editors may see the list (as before); admins may also deactivate (update).
drop policy if exists "newsletter: admin update" on public.newsletter_subscribers;
create policy "newsletter: admin update" on public.newsletter_subscribers for update to authenticated
  using (public.has_role('super_admin','admin')) with check (public.has_role('super_admin','admin'));

commit;
