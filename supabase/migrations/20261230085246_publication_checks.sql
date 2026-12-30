-- One row per public content item, publication and locale. No writes to the CMS.
create table public.hs_publication_checks (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('analysis','flash')),
  item_id bigint not null,
  locale text not null check (locale in ('en','zh','fil')),
  live_at timestamptz not null,
  claimed_at timestamptz not null default now(),
  attempt integer not null default 1,
  checked_at timestamptz,
  outcome text not null default 'running' check (outcome in ('running','ok','summary','fallback','pending','failed','slow')),
  path text,
  details jsonb not null default '[]'::jsonb,
  unique (kind,item_id,locale,live_at)
);
alter table public.hs_publication_checks enable row level security;
revoke all on public.hs_publication_checks from public, anon, authenticated;
grant select,insert,update on public.hs_publication_checks to service_role;
create index hs_publication_report on public.hs_publication_checks (checked_at desc);

-- Capture the rollout cutoff once. This is independent of upstream RSS dates.
-- A failed worker can lose its lease without permanently losing a publication.
create function public.hs_claim_publication_checks()
returns table(check_id bigint,kind text,item_id bigint,locale text,live_at timestamptz,
  attempt integer, slug text, source_title text, content_hash text, details jsonb)
language sql security invoker set search_path = '' as $$
  with published as (
    select 'flash'::text kind, f.id item_id, f.created_at live_at, null::text slug,
      coalesce(nullif(f.title_en,''),f.title,'') source_title, f.content_hash
    from public.flash_news f
    where f.created_at >= greatest(timestamptz '2026-12-30 06:30+00', now()-interval '7 days')
      and f.created_at <= now()-interval '1 hour'
    union all
    select 'analysis', a.id, greatest(a.created_at,a.published_at), a.slug, null, null
    from public.articles a
    where a.is_published and a.category='analysis'
      and greatest(a.created_at,a.published_at) >= greatest(timestamptz '2026-12-30 06:30+00', now()-interval '7 days')
      and greatest(a.created_at,a.published_at) <= now()-interval '1 hour'
  ), due as (
    select p.kind,p.item_id,l.locale,p.live_at
    from published p cross join (values ('en'),('zh'),('fil')) l(locale)
    left join public.hs_publication_checks c
      on (c.kind,c.item_id,c.locale,c.live_at) = (p.kind,p.item_id,l.locale,p.live_at)
    where c.id is null or (c.outcome='running' and c.claimed_at<now()-interval '4 minutes')
      or (c.outcome in ('failed','fallback','pending','slow') and c.attempt<2
          and c.checked_at <= now()-interval '2 minutes')
    order by p.live_at,p.kind,p.item_id,l.locale limit 24
  ), claim as (
    insert into public.hs_publication_checks as c (kind,item_id,locale,live_at)
    select * from due
    on conflict (kind,item_id,locale,live_at) do update
      set attempt=c.attempt+1, claimed_at=now(), outcome='running', checked_at=null
      where (c.outcome='running' and c.claimed_at<now()-interval '4 minutes')
        or (c.outcome in ('failed','fallback','pending','slow') and c.attempt<2
            and c.checked_at <= now()-interval '2 minutes')
    returning c.*
  )
  select c.id,c.kind,c.item_id,c.locale,c.live_at,c.attempt,p.slug,p.source_title,p.content_hash,c.details
  from claim c join published p on p.kind=c.kind and p.item_id=c.item_id
  order by c.live_at,c.kind,c.item_id,c.locale;
$$;
revoke all on function public.hs_claim_publication_checks() from public,anon,authenticated;
grant execute on function public.hs_claim_publication_checks() to service_role;
