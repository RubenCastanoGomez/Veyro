-- Keep one current location row per driver and event. Historical tracking, if
-- required later, belongs in a separate retention-managed table.

alter table public.driver_locations
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now();

update public.driver_locations
set
  created_at = least(created_at, recorded_at),
  updated_at = greatest(updated_at, recorded_at);

-- Invalid coordinates cannot represent a current driver position. Removing
-- them before ranking preserves the newest valid position for each pair.
delete from public.driver_locations
where latitude < -90
   or latitude > 90
   or longitude < -180
   or longitude > 180;

with ranked_locations as (
  select
    id,
    row_number() over (
      partition by event_id, driver_id
      order by recorded_at desc, updated_at desc, created_at desc, id desc
    ) as row_number
  from public.driver_locations
)
delete from public.driver_locations
using ranked_locations
where driver_locations.id = ranked_locations.id
  and ranked_locations.row_number > 1;

drop index if exists public.driver_locations_driver_recorded_idx;

alter table public.driver_locations
  drop constraint if exists driver_locations_event_driver_key;

alter table public.driver_locations
  add constraint driver_locations_event_driver_key
  unique (event_id, driver_id);

alter table public.driver_locations
  drop constraint if exists driver_locations_latitude_check,
  drop constraint if exists driver_locations_longitude_check,
  drop constraint if exists driver_locations_accuracy_check;

alter table public.driver_locations
  add constraint driver_locations_latitude_check
    check (latitude between -90 and 90),
  add constraint driver_locations_longitude_check
    check (longitude between -180 and 180),
  add constraint driver_locations_accuracy_check
    check (accuracy_meters is null or accuracy_meters between 0 and 100000);

create or replace function public.keep_newest_driver_location()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.id <> old.id
    or new.event_id <> old.event_id
    or new.driver_id <> old.driver_id then
    raise exception 'Driver location identity cannot be changed.';
  end if;

  if new.recorded_at < old.recorded_at then
    return null;
  end if;

  new.created_at = old.created_at;
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists driver_locations_keep_newest
on public.driver_locations;

create trigger driver_locations_keep_newest
before update on public.driver_locations
for each row execute function public.keep_newest_driver_location();

create or replace function public.sync_driver_latest_location()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.drivers
  set
    last_known_latitude = new.latitude,
    last_known_longitude = new.longitude,
    last_location_updated_at = new.recorded_at
  where id = new.driver_id
    and event_id = new.event_id;

  return new;
end;
$$;

drop trigger if exists driver_locations_sync_latest
on public.driver_locations;

create trigger driver_locations_sync_latest
after insert or update of latitude, longitude, recorded_at
on public.driver_locations
for each row execute function public.sync_driver_latest_location();

-- Resynchronize the denormalized driver fields with the rows retained above.
update public.drivers
set
  last_known_latitude = driver_locations.latitude,
  last_known_longitude = driver_locations.longitude,
  last_location_updated_at = driver_locations.recorded_at
from public.driver_locations
where drivers.id = driver_locations.driver_id
  and drivers.event_id = driver_locations.event_id;

-- Event access must still be active when a driver writes current location.
create or replace function public.is_driver_for_event(
  target_event_id uuid,
  target_driver_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.drivers
    join public.event_memberships
      on event_memberships.event_id = drivers.event_id
     and event_memberships.user_id = drivers.user_id
    where drivers.id = target_driver_id
      and drivers.event_id = target_event_id
      and drivers.user_id = auth.uid()
      and event_memberships.role = 'driver'
      and event_memberships.status = 'active'
  );
$$;

drop policy if exists "Drivers can read their own current location"
on public.driver_locations;

create policy "Drivers can read their own current location"
on public.driver_locations for select
to authenticated
using (public.is_driver_for_event(event_id, driver_id));

drop policy if exists "Drivers can update their own locations"
on public.driver_locations;

create policy "Drivers can update their own locations"
on public.driver_locations for update
to authenticated
using (public.is_driver_for_event(event_id, driver_id))
with check (public.is_driver_for_event(event_id, driver_id));
