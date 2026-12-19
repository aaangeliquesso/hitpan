alter table public.vanity_items
  add column if not exists date_year integer,
  add column if not exists date_month integer,
  add column if not exists date_day integer,
  add column if not exists date_precision text;

update public.vanity_items
set
  date_year = extract(year from acquired_on::date)::integer,
  date_month = extract(month from acquired_on::date)::integer,
  date_day = extract(day from acquired_on::date)::integer,
  date_precision = 'day'
where date_year is null and acquired_on is not null;

alter table public.vanity_items
  drop constraint if exists vanity_items_date_precision_check,
  add constraint vanity_items_date_precision_check
    check (date_precision is null or date_precision in ('year', 'month', 'day'));
