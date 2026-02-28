create extension if not exists pgcrypto;

create or replace function public.hhmm_to_minutes(p_time text)
returns int
language plpgsql
immutable
as $$
declare
  v_hour int;
  v_min int;
begin
  if p_time is null or p_time !~ '^([01][0-9]|2[0-3]):([0-5][0-9])$' then
    raise exception 'INVALID_TIME_FORMAT';
  end if;

  v_hour := split_part(p_time, ':', 1)::int;
  v_min := split_part(p_time, ':', 2)::int;

  return (v_hour * 60) + v_min;
end;
$$;

create or replace function public.minutes_to_hhmm(p_minutes int)
returns text
language sql
immutable
as $$
  select lpad(((p_minutes / 60) % 24)::text, 2, '0') || ':' || lpad((p_minutes % 60)::text, 2, '0');
$$;

create table if not exists public.facilities (
  id uuid primary key,
  name text not null,
  opening_time text not null check (opening_time ~ '^([01][0-9]|2[0-3]):([0-5][0-9])$'),
  closing_time text not null check (closing_time ~ '^([01][0-9]|2[0-3]):([0-5][0-9])$'),
  slot_minutes int not null check (slot_minutes in (30, 60, 90, 120)),
  created_at timestamptz not null default now()
);

create table if not exists public.pitches (
  id uuid primary key default gen_random_uuid(),
  facility_id uuid not null references public.facilities(id) on delete cascade,
  name text not null,
  default_hourly_price int not null check (default_hourly_price >= 0),
  created_at timestamptz not null default now()
);

create table if not exists public.pitch_price_rules (
  id uuid primary key default gen_random_uuid(),
  facility_id uuid not null references public.facilities(id) on delete cascade,
  pitch_id uuid not null references public.pitches(id) on delete cascade,
  day_of_week int not null check (day_of_week between 0 and 6),
  start_time text not null check (start_time ~ '^([01][0-9]|2[0-3]):([0-5][0-9])$'),
  end_time text not null check (end_time ~ '^([01][0-9]|2[0-3]):([0-5][0-9])$'),
  hourly_price int not null check (hourly_price >= 0),
  created_at timestamptz not null default now(),
  check (public.hhmm_to_minutes(start_time) < public.hhmm_to_minutes(end_time))
);

create table if not exists public.reservation_groups (
  id uuid primary key default gen_random_uuid(),
  facility_id uuid not null references public.facilities(id) on delete cascade,
  pitch_id uuid not null references public.pitches(id) on delete restrict,
  date date not null,
  start_time text not null check (start_time ~ '^([01][0-9]|2[0-3]):([0-5][0-9])$'),
  slot_count int not null check (slot_count > 0),
  name text not null,
  phone text,
  total_price int not null check (total_price >= 0),
  deposit int not null default 0 check (deposit >= 0),
  note text,
  attendance_status text not null default 'PENDING' check (attendance_status in ('PENDING', 'ARRIVED', 'NO_SHOW')),
  checked_in_at timestamptz,
  status text not null default 'ACTIVE' check (status in ('ACTIVE', 'CANCELLED')),
  created_at timestamptz not null default now()
);

create table if not exists public.reservation_slots (
  id uuid primary key default gen_random_uuid(),
  facility_id uuid not null references public.facilities(id) on delete cascade,
  pitch_id uuid not null references public.pitches(id) on delete restrict,
  date date not null,
  slot_start_time text not null check (slot_start_time ~ '^([01][0-9]|2[0-3]):([0-5][0-9])$'),
  group_id uuid not null references public.reservation_groups(id) on delete cascade,
  status text not null default 'ACTIVE' check (status in ('ACTIVE', 'CANCELLED')),
  created_at timestamptz not null default now()
);

create table if not exists public.cash_expenses (
  id uuid primary key default gen_random_uuid(),
  facility_id uuid not null references public.facilities(id) on delete cascade,
  date date not null,
  category text not null,
  amount int not null check (amount >= 0),
  note text,
  created_at timestamptz not null default now()
);

alter table public.reservation_groups
  add column if not exists attendance_status text;
alter table public.reservation_groups
  add column if not exists checked_in_at timestamptz;
alter table public.reservation_groups
  alter column attendance_status set default 'PENDING';
update public.reservation_groups
set attendance_status = 'PENDING'
where attendance_status is null;
alter table public.reservation_groups
  alter column attendance_status set not null;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'reservation_groups_attendance_status_check'
      and conrelid = 'public.reservation_groups'::regclass
  ) then
    alter table public.reservation_groups
      add constraint reservation_groups_attendance_status_check
      check (attendance_status in ('PENDING', 'ARRIVED', 'NO_SHOW'));
  end if;
end;
$$;

create unique index if not exists reservation_slots_active_unique
  on public.reservation_slots (facility_id, pitch_id, date, slot_start_time)
  where status = 'ACTIVE';

create index if not exists pitch_price_rules_facility_pitch_day_idx
  on public.pitch_price_rules (facility_id, pitch_id, day_of_week, start_time, end_time);

create index if not exists reservation_groups_facility_date_idx
  on public.reservation_groups (facility_id, date);

create index if not exists reservation_groups_facility_pitch_date_idx
  on public.reservation_groups (facility_id, pitch_id, date);

create index if not exists reservation_slots_facility_date_idx
  on public.reservation_slots (facility_id, date);

create index if not exists reservation_slots_facility_pitch_date_idx
  on public.reservation_slots (facility_id, pitch_id, date);

create index if not exists cash_expenses_facility_date_idx
  on public.cash_expenses (facility_id, date);

grant usage on schema public to authenticated, service_role;
grant all on all tables in schema public to authenticated, service_role;
grant all on all routines in schema public to authenticated, service_role;
grant all on all sequences in schema public to authenticated, service_role;

alter default privileges in schema public
  grant all on tables to authenticated, service_role;
alter default privileges in schema public
  grant all on routines to authenticated, service_role;
alter default privileges in schema public
  grant all on sequences to authenticated, service_role;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_facility_name text;
  v_opening_time text;
  v_closing_time text;
  v_slot_minutes int := 60;
  v_pitch_name text;
  v_pitch_price int := 2000;
begin
  v_facility_name := coalesce(new.raw_user_meta_data ->> 'facility_name', 'Tesisim');
  v_opening_time := coalesce(new.raw_user_meta_data ->> 'opening_time', '09:00');
  v_closing_time := coalesce(new.raw_user_meta_data ->> 'closing_time', '23:00');
  v_pitch_name := coalesce(new.raw_user_meta_data ->> 'first_pitch_name', 'Saha 1');

  if coalesce(new.raw_user_meta_data ->> 'slot_minutes', '') ~ '^\d+$' then
    v_slot_minutes := (new.raw_user_meta_data ->> 'slot_minutes')::int;
  end if;

  if v_slot_minutes not in (30, 60, 90, 120) then
    v_slot_minutes := 60;
  end if;

  if coalesce(new.raw_user_meta_data ->> 'first_pitch_price', '') ~ '^\d+$' then
    v_pitch_price := greatest((new.raw_user_meta_data ->> 'first_pitch_price')::int, 0);
  end if;

  insert into public.facilities (id, name, opening_time, closing_time, slot_minutes)
  values (new.id, v_facility_name, v_opening_time, v_closing_time, v_slot_minutes)
  on conflict (id) do nothing;

  insert into public.pitches (facility_id, name, default_hourly_price)
  values (new.id, v_pitch_name, v_pitch_price);

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.create_reservation_with_slots(
  p_pitch_id uuid,
  p_date date,
  p_start_time text,
  p_slot_count int,
  p_name text,
  p_phone text default null,
  p_total_price int default 0,
  p_deposit int default 0,
  p_note text default null
)
returns uuid
language plpgsql
set search_path = public
as $$
declare
  v_facility_id uuid := auth.uid();
  v_group_id uuid;
  v_opening text;
  v_closing text;
  v_slot_minutes int;
  v_open_min int;
  v_close_min int;
  v_start_min int;
  v_slot_time text;
  v_i int;
begin
  if v_facility_id is null then
    raise exception 'UNAUTHORIZED';
  end if;

  select opening_time, closing_time, slot_minutes
  into v_opening, v_closing, v_slot_minutes
  from public.facilities
  where id = v_facility_id;

  if not found then
    raise exception 'FACILITY_NOT_FOUND';
  end if;

  if not exists (
    select 1 from public.pitches
    where id = p_pitch_id and facility_id = v_facility_id
  ) then
    raise exception 'PITCH_NOT_FOUND';
  end if;

  if p_slot_count is null or p_slot_count < 1 then
    raise exception 'INVALID_SLOT_COUNT';
  end if;

  if p_total_price < 0 or p_deposit < 0 then
    raise exception 'INVALID_PRICE';
  end if;

  if p_deposit > p_total_price then
    raise exception 'INVALID_PRICE';
  end if;

  v_open_min := public.hhmm_to_minutes(v_opening);
  v_close_min := public.hhmm_to_minutes(v_closing);
  v_start_min := public.hhmm_to_minutes(p_start_time);

  if v_start_min < v_open_min or v_start_min >= v_close_min then
    raise exception 'OUT_OF_HOURS';
  end if;

  if ((v_start_min - v_open_min) % v_slot_minutes) <> 0 then
    raise exception 'INVALID_SLOT_ALIGNMENT';
  end if;

  perform pg_advisory_xact_lock(hashtext(v_facility_id::text || ':' || p_pitch_id::text || ':' || p_date::text));

  for v_i in 0..(p_slot_count - 1) loop
    v_slot_time := public.minutes_to_hhmm(v_start_min + (v_i * v_slot_minutes));

    if public.hhmm_to_minutes(v_slot_time) + v_slot_minutes > v_close_min then
      raise exception 'OUT_OF_HOURS';
    end if;

    if exists (
      select 1 from public.reservation_slots
      where facility_id = v_facility_id
        and pitch_id = p_pitch_id
        and date = p_date
        and slot_start_time = v_slot_time
        and status = 'ACTIVE'
    ) then
      raise exception 'SLOT_CONFLICT';
    end if;
  end loop;

  insert into public.reservation_groups (
    facility_id,
    pitch_id,
    date,
    start_time,
    slot_count,
    name,
    phone,
    total_price,
    deposit,
    note,
    status
  )
  values (
    v_facility_id,
    p_pitch_id,
    p_date,
    p_start_time,
    p_slot_count,
    p_name,
    nullif(trim(p_phone), ''),
    p_total_price,
    p_deposit,
    nullif(trim(p_note), ''),
    'ACTIVE'
  )
  returning id into v_group_id;

  begin
    for v_i in 0..(p_slot_count - 1) loop
      v_slot_time := public.minutes_to_hhmm(v_start_min + (v_i * v_slot_minutes));

      insert into public.reservation_slots (
        facility_id,
        pitch_id,
        date,
        slot_start_time,
        group_id,
        status
      )
      values (
        v_facility_id,
        p_pitch_id,
        p_date,
        v_slot_time,
        v_group_id,
        'ACTIVE'
      );
    end loop;
  exception
    when unique_violation then
      raise exception 'SLOT_CONFLICT';
  end;

  return v_group_id;
end;
$$;

create or replace function public.cancel_reservation_group(
  p_group_id uuid
)
returns void
language plpgsql
set search_path = public
as $$
declare
  v_facility_id uuid := auth.uid();
  v_current_status text;
begin
  if v_facility_id is null then
    raise exception 'UNAUTHORIZED';
  end if;

  select status into v_current_status
  from public.reservation_groups
  where id = p_group_id
    and facility_id = v_facility_id
  for update;

  if not found then
    raise exception 'GROUP_NOT_FOUND';
  end if;

  if v_current_status = 'CANCELLED' then
    return;
  end if;

  update public.reservation_groups
  set status = 'CANCELLED'
  where id = p_group_id
    and facility_id = v_facility_id;

  update public.reservation_slots
  set status = 'CANCELLED'
  where group_id = p_group_id
    and facility_id = v_facility_id;
end;
$$;

create or replace function public.update_reservation_attendance(
  p_group_id uuid,
  p_attendance_status text
)
returns void
language plpgsql
set search_path = public
as $$
declare
  v_facility_id uuid := auth.uid();
begin
  if v_facility_id is null then
    raise exception 'UNAUTHORIZED';
  end if;

  if p_attendance_status not in ('PENDING', 'ARRIVED', 'NO_SHOW') then
    raise exception 'INVALID_ATTENDANCE_STATUS';
  end if;

  update public.reservation_groups
  set
    attendance_status = p_attendance_status,
    checked_in_at = case
      when p_attendance_status = 'PENDING' then null
      else now()
    end
  where id = p_group_id
    and facility_id = v_facility_id
    and status = 'ACTIVE';

  if not found then
    raise exception 'GROUP_NOT_FOUND';
  end if;
end;
$$;

create or replace function public.update_reservation_group_slots(
  p_group_id uuid,
  p_pitch_id uuid,
  p_date date,
  p_start_time text,
  p_slot_count int,
  p_name text,
  p_phone text default null,
  p_total_price int default 0,
  p_deposit int default 0,
  p_note text default null
)
returns void
language plpgsql
set search_path = public
as $$
declare
  v_facility_id uuid := auth.uid();
  v_current_status text;
  v_opening text;
  v_closing text;
  v_slot_minutes int;
  v_open_min int;
  v_close_min int;
  v_start_min int;
  v_slot_time text;
  v_i int;
  v_old_pitch_id uuid;
  v_old_date date;
begin
  if v_facility_id is null then
    raise exception 'UNAUTHORIZED';
  end if;

  select status, pitch_id, date
  into v_current_status, v_old_pitch_id, v_old_date
  from public.reservation_groups
  where id = p_group_id
    and facility_id = v_facility_id
  for update;

  if not found then
    raise exception 'GROUP_NOT_FOUND';
  end if;

  if v_current_status <> 'ACTIVE' then
    raise exception 'GROUP_NOT_ACTIVE';
  end if;

  if not exists (
    select 1 from public.pitches
    where id = p_pitch_id and facility_id = v_facility_id
  ) then
    raise exception 'PITCH_NOT_FOUND';
  end if;

  if p_slot_count is null or p_slot_count < 1 then
    raise exception 'INVALID_SLOT_COUNT';
  end if;

  if p_total_price < 0 or p_deposit < 0 or p_deposit > p_total_price then
    raise exception 'INVALID_PRICE';
  end if;

  select opening_time, closing_time, slot_minutes
  into v_opening, v_closing, v_slot_minutes
  from public.facilities
  where id = v_facility_id;

  if not found then
    raise exception 'FACILITY_NOT_FOUND';
  end if;

  v_open_min := public.hhmm_to_minutes(v_opening);
  v_close_min := public.hhmm_to_minutes(v_closing);
  v_start_min := public.hhmm_to_minutes(p_start_time);

  if v_start_min < v_open_min or v_start_min >= v_close_min then
    raise exception 'OUT_OF_HOURS';
  end if;

  if ((v_start_min - v_open_min) % v_slot_minutes) <> 0 then
    raise exception 'INVALID_SLOT_ALIGNMENT';
  end if;

  perform pg_advisory_xact_lock(hashtext(v_facility_id::text || ':' || p_pitch_id::text || ':' || p_date::text));
  perform pg_advisory_xact_lock(hashtext(v_facility_id::text || ':' || v_old_pitch_id::text || ':' || v_old_date::text));

  for v_i in 0..(p_slot_count - 1) loop
    v_slot_time := public.minutes_to_hhmm(v_start_min + (v_i * v_slot_minutes));

    if public.hhmm_to_minutes(v_slot_time) + v_slot_minutes > v_close_min then
      raise exception 'OUT_OF_HOURS';
    end if;

    if exists (
      select 1 from public.reservation_slots
      where facility_id = v_facility_id
        and pitch_id = p_pitch_id
        and date = p_date
        and slot_start_time = v_slot_time
        and status = 'ACTIVE'
        and group_id <> p_group_id
    ) then
      raise exception 'SLOT_CONFLICT';
    end if;
  end loop;

  update public.reservation_groups
  set
    pitch_id = p_pitch_id,
    date = p_date,
    start_time = p_start_time,
    slot_count = p_slot_count,
    name = p_name,
    phone = nullif(trim(p_phone), ''),
    total_price = p_total_price,
    deposit = p_deposit,
    note = nullif(trim(p_note), '')
  where id = p_group_id
    and facility_id = v_facility_id;

  delete from public.reservation_slots
  where group_id = p_group_id
    and facility_id = v_facility_id
    and status = 'ACTIVE';

  begin
    for v_i in 0..(p_slot_count - 1) loop
      v_slot_time := public.minutes_to_hhmm(v_start_min + (v_i * v_slot_minutes));

      insert into public.reservation_slots (
        facility_id,
        pitch_id,
        date,
        slot_start_time,
        group_id,
        status
      )
      values (
        v_facility_id,
        p_pitch_id,
        p_date,
        v_slot_time,
        p_group_id,
        'ACTIVE'
      );
    end loop;
  exception
    when unique_violation then
      raise exception 'SLOT_CONFLICT';
  end;
end;
$$;
