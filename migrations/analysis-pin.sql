-- One independent lead slot. Existing curated articles keep their featured flags.
set local lock_timeout = '3s';
alter table public.articles add column if not exists is_pinned boolean not null default false;
create unique index if not exists articles_single_published_analysis_pin
  on public.articles (is_pinned)
  where is_pinned and is_published and category = 'analysis';
notify pgrst, 'reload schema';
