begin;
create table if not exists public.flash_toast_seen (
  ip_hash text not null,
  flash_id text not null,
  seen_at timestamptz not null default clock_timestamp(),
  primary key (ip_hash, flash_id)
);
alter table public.flash_toast_seen enable row level security;
revoke all on public.flash_toast_seen from public, anon, authenticated;
grant select, insert, update on public.flash_toast_seen to service_role;
commit;
