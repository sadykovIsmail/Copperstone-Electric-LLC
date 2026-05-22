create extension if not exists pgcrypto;

create table if not exists public.site_content_versions (
  id bigserial primary key,
  homepage_id text not null default 'homepage',
  content jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  created_by uuid,
  note text,
  constraint site_content_versions_homepage check (homepage_id = 'homepage')
);

alter table public.site_content_versions enable row level security;

create policy "Authenticated can insert site content versions"
on public.site_content_versions
for insert
to authenticated
with check (homepage_id = 'homepage');

create policy "Authenticated can read site content versions"
on public.site_content_versions
for select
to authenticated
using (homepage_id = 'homepage');

create policy "Authenticated can delete site content versions"
on public.site_content_versions
for delete
to authenticated
using (homepage_id = 'homepage');

-- Optional: keep a small seed so there is at least one row for testing
insert into public.site_content_versions (homepage_id, content, note)
values ('homepage', '{}'::jsonb, 'initial seed')
on conflict do nothing;
