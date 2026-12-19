alter table public.vanity_items
  add column if not exists purchases jsonb not null default '[]'::jsonb;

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
where purchases = '[]'::jsonb;

alter table public.progress_logs
  add column if not exists purchase_id text;

update public.progress_logs
set purchase_id = 'purchase-1'
where purchase_id is null;
