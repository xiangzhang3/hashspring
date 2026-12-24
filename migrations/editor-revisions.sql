begin;
alter table public.articles add column if not exists title_fil text;
alter table public.articles add column if not exists editorial_updated_at timestamptz;
create table if not exists public.article_revisions (
  slug text not null,
  version_at timestamptz not null default clock_timestamp(),
  previous_row jsonb not null,
  primary key(slug,version_at)
);
alter table public.article_revisions enable row level security;
revoke all on public.article_revisions from public, anon, authenticated;
grant insert on public.article_revisions to service_role;
create or replace function public.revise_analysis(target_slug text, expected_version text, draft jsonb)
returns boolean language plpgsql security invoker set search_path='' as $$
declare prior public.articles%rowtype;
begin
  select * into strict prior from public.articles where slug=target_slug and category='analysis' and (is_published or 'editor-review'=any(tags)) for update;
  if prior.editorial_updated_at is distinct from expected_version::timestamptz then return false; end if;
  if prior.content is not distinct from draft->>'content' and prior.content_en is not distinct from draft->>'content_en' then return false; end if;
  insert into public.article_revisions(slug,previous_row) values(target_slug,to_jsonb(prior));
  update public.articles set title=draft->>'title',title_en=draft->>'title_en',
    content=draft->>'content',content_en=draft->>'content_en',content_html='',content_html_en='',
    title_fil=null,content_html_fil=null,content_fil=null,excerpt_fil=null,
    excerpt=left(draft->>'content',160),excerpt_en=left(draft->>'content_en',250),
    char_count=length(draft->>'content'),read_time=ceil(length(draft->>'content')/500.0),
    editorial_updated_at=case when prior.is_published then clock_timestamp() else null end,
    published_at=case when prior.is_published then prior.published_at else clock_timestamp() end,
    is_published=true,tags=array_remove(tags,'editor-review'),locale='zh' where id=prior.id;
  return true;
end $$;
revoke all on function public.revise_analysis(text,text,jsonb) from public,anon,authenticated;
grant execute on function public.revise_analysis(text,text,jsonb) to service_role;
commit;
