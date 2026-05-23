create table if not exists public.admin_users (
  email text primary key,
  created_at timestamptz not null default timezone('utc', now()),
  constraint admin_users_email_lowercase check (email = lower(email))
);

alter table public.admin_users enable row level security;

create or replace function public.is_admin_user()
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select exists (
    select 1
    from auth.users u
    join public.admin_users a on a.email = lower(u.email)
    where u.id = auth.uid()
  );
$$;

create or replace function public.has_mfa_aal2()
returns boolean
language sql
stable
as $$
  select coalesce((select auth.jwt()->>'aal'), 'aal1') = 'aal2';
$$;

create or replace function public.is_admin_mfa_session()
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select public.is_admin_user() and public.has_mfa_aal2();
$$;

grant execute on function public.is_admin_user() to authenticated;
grant execute on function public.has_mfa_aal2() to authenticated;
grant execute on function public.is_admin_mfa_session() to authenticated;

drop policy if exists "Authenticated users can insert homepage content" on public.site_content;
drop policy if exists "Authenticated users can update homepage content" on public.site_content;

create policy "Admin with MFA can insert homepage content"
on public.site_content
for insert
to authenticated
with check (id = 'homepage' and public.is_admin_mfa_session());

create policy "Admin with MFA can update homepage content"
on public.site_content
for update
to authenticated
using (id = 'homepage' and public.is_admin_mfa_session())
with check (id = 'homepage' and public.is_admin_mfa_session());

drop policy if exists "Authenticated can insert site content versions" on public.site_content_versions;
drop policy if exists "Authenticated can read site content versions" on public.site_content_versions;
drop policy if exists "Authenticated can delete site content versions" on public.site_content_versions;

create policy "Admin with MFA can insert site content versions"
on public.site_content_versions
for insert
to authenticated
with check (homepage_id = 'homepage' and public.is_admin_mfa_session());

create policy "Admin with MFA can read site content versions"
on public.site_content_versions
for select
to authenticated
using (homepage_id = 'homepage' and public.is_admin_mfa_session());

create policy "Admin with MFA can delete site content versions"
on public.site_content_versions
for delete
to authenticated
using (homepage_id = 'homepage' and public.is_admin_mfa_session());

create policy "Admin with MFA can read all projects"
on public.projects
for select
to authenticated
using (public.is_admin_mfa_session());

create policy "Admin with MFA can insert projects"
on public.projects
for insert
to authenticated
with check (public.is_admin_mfa_session());

create policy "Admin with MFA can update projects"
on public.projects
for update
to authenticated
using (public.is_admin_mfa_session())
with check (public.is_admin_mfa_session());

create policy "Admin with MFA can delete projects"
on public.projects
for delete
to authenticated
using (public.is_admin_mfa_session());

create policy "Admin with MFA can upload project images"
on storage.objects
for insert
to authenticated
with check (bucket_id = 'project-images' and public.is_admin_mfa_session());

create policy "Admin with MFA can update project images"
on storage.objects
for update
to authenticated
using (bucket_id = 'project-images' and public.is_admin_mfa_session())
with check (bucket_id = 'project-images' and public.is_admin_mfa_session());

create policy "Admin with MFA can delete project images"
on storage.objects
for delete
to authenticated
using (bucket_id = 'project-images' and public.is_admin_mfa_session());
