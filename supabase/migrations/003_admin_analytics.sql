-- =====================================================================
-- 003 — Admin analytics helper (additive, idempotent, safe to re-run)
-- Run after 001 and 002. Creates one read-only function; changes no data.
-- =====================================================================
begin;

-- Most-viewed articles within a period (from the privacy-friendly daily totals).
create or replace function public.analytics_top_articles(since date, lim int default 20)
returns table (news_id bigint, title text, published_at timestamptz, views bigint)
language sql stable security definer set search_path = public as $$
  select n.id, n.title, n.published_at, sum(v.views)::bigint
    from public.news_views_daily v
    join public.news n on n.id = v.news_id
   where public.is_staff() and v.day >= since
   group by n.id, n.title, n.published_at
   order by 4 desc
   limit least(greatest(lim, 1), 200)
$$;
revoke all on function public.analytics_top_articles(date, int) from public, anon;
grant execute on function public.analytics_top_articles(date, int) to authenticated;

commit;
