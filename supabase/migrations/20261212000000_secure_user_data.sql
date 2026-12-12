-- Lock down every application-owned table and the progress photo bucket.

alter table public.vanity_items enable row level security;
alter table public.progress_logs enable row level security;
alter table public.wishlist_items enable row level security;

drop policy if exists "vanity_items_select_own" on public.vanity_items;
create policy "vanity_items_select_own"
on public.vanity_items
for select
to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists "vanity_items_insert_own" on public.vanity_items;
create policy "vanity_items_insert_own"
on public.vanity_items
for insert
to authenticated
with check ((select auth.uid()) = user_id);

drop policy if exists "vanity_items_update_own" on public.vanity_items;
create policy "vanity_items_update_own"
on public.vanity_items
for update
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

drop policy if exists "vanity_items_delete_own" on public.vanity_items;
create policy "vanity_items_delete_own"
on public.vanity_items
for delete
to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists "progress_logs_select_own" on public.progress_logs;
create policy "progress_logs_select_own"
on public.progress_logs
for select
to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists "progress_logs_insert_own" on public.progress_logs;
create policy "progress_logs_insert_own"
on public.progress_logs
for insert
to authenticated
with check ((select auth.uid()) = user_id);

drop policy if exists "progress_logs_update_own" on public.progress_logs;
create policy "progress_logs_update_own"
on public.progress_logs
for update
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

drop policy if exists "progress_logs_delete_own" on public.progress_logs;
create policy "progress_logs_delete_own"
on public.progress_logs
for delete
to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists "wishlist_items_select_own" on public.wishlist_items;
create policy "wishlist_items_select_own"
on public.wishlist_items
for select
to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists "wishlist_items_insert_own" on public.wishlist_items;
create policy "wishlist_items_insert_own"
on public.wishlist_items
for insert
to authenticated
with check ((select auth.uid()) = user_id);

drop policy if exists "wishlist_items_update_own" on public.wishlist_items;
create policy "wishlist_items_update_own"
on public.wishlist_items
for update
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

drop policy if exists "wishlist_items_delete_own" on public.wishlist_items;
create policy "wishlist_items_delete_own"
on public.wishlist_items
for delete
to authenticated
using ((select auth.uid()) = user_id);

insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'progress-photos',
  'progress-photos',
  false,
  10485760,
  array['image/jpeg', 'image/png', 'image/heic', 'image/heif']
)
on conflict (id) do update
set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Existing public URLs cannot be accessed after the bucket becomes private.
-- Store their object paths instead so the app can create short-lived signed URLs.
update public.progress_logs
set photo_url = substring(
  photo_url from '.*/object/public/progress-photos/(.*)$'
)
where photo_url ~ '.*/object/public/progress-photos/';

drop policy if exists "progress_photos_select_own" on storage.objects;
create policy "progress_photos_select_own"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'progress-photos'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists "progress_photos_insert_own" on storage.objects;
create policy "progress_photos_insert_own"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'progress-photos'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists "progress_photos_update_own" on storage.objects;
create policy "progress_photos_update_own"
on storage.objects
for update
to authenticated
using (
  bucket_id = 'progress-photos'
  and (storage.foldername(name))[1] = (select auth.uid())::text
)
with check (
  bucket_id = 'progress-photos'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists "progress_photos_delete_own" on storage.objects;
create policy "progress_photos_delete_own"
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'progress-photos'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

create or replace function public.delete_user_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := (select auth.uid());
begin
  if current_user_id is null then
    raise exception 'Authentication required'
      using errcode = '42501';
  end if;

  delete from storage.objects
  where bucket_id = 'progress-photos'
    and (storage.foldername(name))[1] = current_user_id::text;

  delete from public.progress_logs
  where user_id = current_user_id;

  delete from public.vanity_items
  where user_id = current_user_id;

  delete from public.wishlist_items
  where user_id = current_user_id;

  delete from auth.users
  where id = current_user_id;
end;
$$;

revoke all on function public.delete_user_account() from public;
grant execute on function public.delete_user_account() to authenticated;
