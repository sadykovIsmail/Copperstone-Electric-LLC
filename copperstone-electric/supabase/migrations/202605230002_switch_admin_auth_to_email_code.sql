create or replace function public.is_admin_session()
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select public.is_admin_user();
$$;

grant execute on function public.is_admin_session() to authenticated;

drop policy if exists "Admin with MFA can insert homepage content" on public.site_content;
drop policy if exists "Admin with MFA can update homepage content" on public.site_content;

create policy "Admin users can insert homepage content"
on public.site_content
for insert
to authenticated
with check (id = 'homepage' and public.is_admin_session());

create policy "Admin users can update homepage content"
on public.site_content
for update
to authenticated
using (id = 'homepage' and public.is_admin_session())
with check (id = 'homepage' and public.is_admin_session());

drop policy if exists "Admin with MFA can insert site content versions" on public.site_content_versions;
drop policy if exists "Admin with MFA can read site content versions" on public.site_content_versions;
drop policy if exists "Admin with MFA can delete site content versions" on public.site_content_versions;

create policy "Admin users can insert site content versions"
on public.site_content_versions
for insert
to authenticated
with check (homepage_id = 'homepage' and public.is_admin_session());

create policy "Admin users can read site content versions"
on public.site_content_versions
for select
to authenticated
using (homepage_id = 'homepage' and public.is_admin_session());

create policy "Admin users can delete site content versions"
on public.site_content_versions
for delete
to authenticated
using (homepage_id = 'homepage' and public.is_admin_session());

drop policy if exists "Admin with MFA can read all projects" on public.projects;
drop policy if exists "Admin with MFA can insert projects" on public.projects;
drop policy if exists "Admin with MFA can update projects" on public.projects;
drop policy if exists "Admin with MFA can delete projects" on public.projects;

create policy "Admin users can read all projects"
on public.projects
for select
to authenticated
using (public.is_admin_session());

create policy "Admin users can insert projects"
on public.projects
for insert
to authenticated
with check (public.is_admin_session());

create policy "Admin users can update projects"
on public.projects
for update
to authenticated
using (public.is_admin_session())
with check (public.is_admin_session());

create policy "Admin users can delete projects"
on public.projects
for delete
to authenticated
using (public.is_admin_session());

drop policy if exists "Admin with MFA can upload project images" on storage.objects;
drop policy if exists "Admin with MFA can update project images" on storage.objects;
drop policy if exists "Admin with MFA can delete project images" on storage.objects;

create policy "Admin users can upload project images"
on storage.objects
for insert
to authenticated
with check (bucket_id = 'project-images' and public.is_admin_session());

create policy "Admin users can update project images"
on storage.objects
for update
to authenticated
using (bucket_id = 'project-images' and public.is_admin_session())
with check (bucket_id = 'project-images' and public.is_admin_session());

create policy "Admin users can delete project images"
on storage.objects
for delete
to authenticated
using (bucket_id = 'project-images' and public.is_admin_session());
