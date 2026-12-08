-- =====================================================================
-- 000 — Align an older/smaller schema with the baseline that 001 expects
--
-- The live site's database already has all of these columns, so there this file changes nothing.
-- A database created from the earlier "nagarkot-network-next/supabase/schema.sql" lacks some
-- legacy columns; this adds them (and copies sort_order → display_order, created_at → subscribed_at).
-- Additive and idempotent: no table, column or row is removed. Run before 001.
-- =====================================================================
begin;

-- categories
alter table public.categories add column if not exists name_english  text;
alter table public.categories add column if not exists description   text;
alter table public.categories add column if not exists color         text;
alter table public.categories add column if not exists icon          text;
alter table public.categories add column if not exists is_active     boolean not null default true;
do $$ begin
  if not exists (select 1 from information_schema.columns
                  where table_schema = 'public' and table_name = 'categories' and column_name = 'display_order') then
    alter table public.categories add column display_order int not null default 0;
    if exists (select 1 from information_schema.columns
                where table_schema = 'public' and table_name = 'categories' and column_name = 'sort_order') then
      update public.categories set display_order = sort_order;
    end if;
  end if;
end $$;

-- news: legacy columns used by the old site and the Facebook webhook
alter table public.news add column if not exists category    text;
alter table public.news add column if not exists source      text;
alter table public.news add column if not exists fb_post_url text;

-- newsletter subscribers
alter table public.newsletter_subscribers add column if not exists is_active boolean not null default true;
do $$ begin
  if not exists (select 1 from information_schema.columns
                  where table_schema = 'public' and table_name = 'newsletter_subscribers' and column_name = 'subscribed_at') then
    alter table public.newsletter_subscribers add column subscribed_at timestamptz not null default now();
    if exists (select 1 from information_schema.columns
                where table_schema = 'public' and table_name = 'newsletter_subscribers' and column_name = 'created_at') then
      update public.newsletter_subscribers set subscribed_at = created_at;
    end if;
  end if;
end $$;

commit;
