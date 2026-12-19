-- Partial date support for vanity_items.
alter table public.vanity_items
  add column if not exists date_year integer,
  add column if not exists date_month integer,
  add column if not exists date_day integer,
  add column if not exists date_precision text,
  add column if not exists purchases jsonb not null default '[]'::jsonb;

alter table public.vanity_items
  drop constraint if exists vanity_items_date_precision_check;

alter table public.vanity_items
  add constraint vanity_items_date_precision_check
  check (date_precision is null or date_precision in ('year', 'month', 'day'));

alter table public.vanity_items
  drop constraint if exists vanity_items_date_month_check;

alter table public.vanity_items
  add constraint vanity_items_date_month_check
  check (date_month is null or (date_month between 1 and 12));

alter table public.vanity_items
  drop constraint if exists vanity_items_date_day_check;

alter table public.vanity_items
  add constraint vanity_items_date_day_check
  check (date_day is null or (date_day between 1 and 31));

update public.vanity_items
set
  date_year = extract(year from acquired_on::date)::integer,
  date_month = extract(month from acquired_on::date)::integer,
  date_day = extract(day from acquired_on::date)::integer,
  date_precision = 'day'
where acquired_on is not null
  and date_year is null;

update public.vanity_items
set date_precision = case
  when date_day is not null then 'day'
  when date_month is not null then 'month'
  else 'year'
end
where date_precision is null;

update public.vanity_items
set purchases = jsonb_build_array(
  jsonb_build_object(
    'id', 'purchase-1',
    'purchaseNumber', 1,
    'isGift', acquisition_type = 'gifted',
    'price', case when acquisition_type = 'bought' then price else null end,
    'date', jsonb_build_object(
      'year', coalesce(date_year, extract(year from acquired_on::date)::integer),
      'month', case when date_precision in ('month', 'day') then date_month else null end,
      'day', case when date_precision = 'day' then date_day else null end
    ),
    'status', case when status = 'finished' then 'finished' else 'in_progress' end,
    'progressLogs', '[]'::jsonb
  )
)
where purchases is null or purchases = '[]'::jsonb;

-- Associate progress logs with a purchase entry.
alter table public.progress_logs
  add column if not exists purchase_id text;

update public.progress_logs
set purchase_id = 'purchase-1'
where purchase_id is null;

-- Quick backfill for legacy rows: purchase_id NULL represents #1.
-- Run this separately if your progress_logs table predates the app migration.
update public.progress_logs
set purchase_id = 'purchase-1'
where purchase_id is null;

-- Keep purchase-level progress available for clients that read purchases.
update public.vanity_items
set purchases = (
  select coalesce(
    jsonb_agg(
      purchase
      || jsonb_build_object(
        'progress',
        case
          when coalesce(purchase->>'status', 'in_progress') = 'finished' then 100
          else coalesce((purchase->>'progress')::integer, 0)
        end
      )
      order by (purchase->>'purchaseNumber')::integer
    ),
    '[]'::jsonb
  )
  from jsonb_array_elements(coalesce(purchases, '[]'::jsonb)) as purchase
)
where purchases is not null and purchases <> '[]'::jsonb;

-- Existing app tables remain RLS-protected; these statements make the
-- policies safe to re-run if the secure-data migration was not applied.
alter table public.vanity_items enable row level security;
alter table public.progress_logs enable row level security;

drop policy if exists "vanity_items_select_own" on public.vanity_items;
create policy "vanity_items_select_own" on public.vanity_items
for select to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists "vanity_items_insert_own" on public.vanity_items;
create policy "vanity_items_insert_own" on public.vanity_items
for insert to authenticated
with check ((select auth.uid()) = user_id);

drop policy if exists "vanity_items_update_own" on public.vanity_items;
create policy "vanity_items_update_own" on public.vanity_items
for update to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

drop policy if exists "vanity_items_delete_own" on public.vanity_items;
create policy "vanity_items_delete_own" on public.vanity_items
for delete to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists "progress_logs_select_own" on public.progress_logs;
create policy "progress_logs_select_own" on public.progress_logs
for select to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists "progress_logs_insert_own" on public.progress_logs;
create policy "progress_logs_insert_own" on public.progress_logs
for insert to authenticated
with check ((select auth.uid()) = user_id);

drop policy if exists "progress_logs_update_own" on public.progress_logs;
create policy "progress_logs_update_own" on public.progress_logs
for update to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

drop policy if exists "progress_logs_delete_own" on public.progress_logs;
create policy "progress_logs_delete_own" on public.progress_logs
for delete to authenticated
using ((select auth.uid()) = user_id);

-- Keep the app's 0 = unrated convention compatible with existing databases.
-- Existing constrained schemas may require 1-5 and reject 0 updates.
alter table public.vanity_items
  drop constraint if exists vanity_items_rating_check;

alter table public.vanity_items
  add constraint vanity_items_rating_check
  check (rating is null or (rating >= 0 and rating <= 5));

notify pgrst, 'reload schema';
