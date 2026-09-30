-- Record real driver work sessions while keeping drivers.* as the current
-- operational projection used by the existing dashboards.

create table if not exists public.driver_shifts (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  driver_id uuid not null references public.drivers(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  duration_seconds bigint,
  status text not null default 'active',
  started_location_latitude numeric(9, 6),
  started_location_longitude numeric(9, 6),
  ended_location_latitude numeric(9, 6),
  ended_location_longitude numeric(9, 6),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint driver_shifts_status_check check (
    status in ('active', 'completed', 'cancelled')
  ),
  constraint driver_shifts_time_check check (
    ended_at is null or ended_at >= started_at
  ),
  constraint driver_shifts_duration_check check (
    (status = 'active' and ended_at is null and duration_seconds is null)
    or (
      status in ('completed', 'cancelled')
      and ended_at is not null
      and duration_seconds is not null
      and duration_seconds >= 0
    )
  ),
  constraint driver_shifts_started_latitude_check check (
    started_location_latitude is null
    or started_location_latitude between -90 and 90
  ),
  constraint driver_shifts_started_longitude_check check (
    started_location_longitude is null
    or started_location_longitude between -180 and 180
  ),
  constraint driver_shifts_ended_latitude_check check (
    ended_location_latitude is null
    or ended_location_latitude between -90 and 90
  ),
  constraint driver_shifts_ended_longitude_check check (
    ended_location_longitude is null
    or ended_location_longitude between -180 and 180
  )
);

create unique index if not exists driver_shifts_one_active_per_driver_event
on public.driver_shifts(event_id, driver_id)
where status = 'active';

create unique index if not exists drivers_event_id_id_user_id_idx
on public.drivers(event_id, id, user_id);

do $$
begin
  alter table public.driver_shifts
    add constraint driver_shifts_driver_scope_fkey
    foreign key (event_id, driver_id, user_id)
    references public.drivers(event_id, id, user_id)
    on delete cascade;
exception
  when duplicate_object then null;
end;
$$;

create index if not exists driver_shifts_event_started_idx
on public.driver_shifts(event_id, started_at desc);

create index if not exists driver_shifts_driver_started_idx
on public.driver_shifts(driver_id, started_at desc);

drop trigger if exists driver_shifts_set_updated_at on public.driver_shifts;

create trigger driver_shifts_set_updated_at
before update on public.driver_shifts
for each row execute function public.set_updated_at();

-- Preserve the current shift window as the first historical record. A future
-- shift_ends_at in the legacy model represented a planned end, not completion.
insert into public.driver_shifts (
  event_id,
  driver_id,
  user_id,
  started_at,
  ended_at,
  duration_seconds,
  status,
  started_location_latitude,
  started_location_longitude,
  ended_location_latitude,
  ended_location_longitude
)
select
  driver.event_id,
  driver.id,
  driver.user_id,
  driver.shift_started_at,
  case
    when driver.status not in ('off_shift', 'offline')
      and (driver.shift_ends_at is null or driver.shift_ends_at > now())
      then null
    else coalesce(driver.shift_ends_at, driver.updated_at, now())
  end,
  case
    when driver.status not in ('off_shift', 'offline')
      and (driver.shift_ends_at is null or driver.shift_ends_at > now())
      then null
    else greatest(
      0,
      floor(extract(epoch from (
        coalesce(driver.shift_ends_at, driver.updated_at, now())
        - driver.shift_started_at
      )))::bigint
    )
  end,
  case
    when driver.status not in ('off_shift', 'offline')
      and (driver.shift_ends_at is null or driver.shift_ends_at > now())
      then 'active'
    else 'completed'
  end,
  driver.last_known_latitude,
  driver.last_known_longitude,
  case
    when driver.status in ('off_shift', 'offline') then driver.last_known_latitude
    else null
  end,
  case
    when driver.status in ('off_shift', 'offline') then driver.last_known_longitude
    else null
  end
from public.drivers driver
where driver.shift_started_at is not null
  and not exists (
    select 1
    from public.driver_shifts existing
    where existing.event_id = driver.event_id
      and existing.driver_id = driver.id
  );

-- In the new model shift_ends_at is the actual end timestamp, not a planned
-- boundary. Active sessions therefore keep it null.
update public.drivers driver
set shift_ends_at = null
where exists (
  select 1
  from public.driver_shifts shift
  where shift.event_id = driver.event_id
    and shift.driver_id = driver.id
    and shift.status = 'active'
);

alter table public.driver_shifts enable row level security;

revoke all on table public.driver_shifts from public, anon, authenticated;
grant select on table public.driver_shifts to authenticated;
grant all on table public.driver_shifts to service_role;

create policy "Drivers can read their own shifts"
on public.driver_shifts for select
to authenticated
using (
  user_id = auth.uid()
  and public.is_driver_for_event(event_id, driver_id)
);

create policy "Event coordinators can read driver shifts"
on public.driver_shifts for select
to authenticated
using (public.has_event_role(event_id, 'coordinator'));

create or replace function public.start_driver_shift(target_event_id uuid)
returns public.driver_shifts
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_driver public.drivers%rowtype;
  current_location public.driver_locations%rowtype;
  current_shift public.driver_shifts%rowtype;
begin
  if auth.uid() is null then
    raise exception 'authentication_required';
  end if;

  select driver.*
  into current_driver
  from public.drivers driver
  join public.event_memberships membership
    on membership.event_id = driver.event_id
   and membership.user_id = driver.user_id
  where driver.event_id = target_event_id
    and driver.user_id = auth.uid()
    and membership.role = 'driver'
    and membership.status = 'active'
  for update of driver;

  if current_driver.id is null then
    raise exception 'active_driver_membership_required';
  end if;

  select *
  into current_shift
  from public.driver_shifts shift
  where shift.event_id = target_event_id
    and shift.driver_id = current_driver.id
    and shift.status = 'active'
  for update;

  if current_shift.id is null then
    select *
    into current_location
    from public.driver_locations location
    where location.event_id = target_event_id
      and location.driver_id = current_driver.id;

    begin
      insert into public.driver_shifts (
        event_id,
        driver_id,
        user_id,
        started_at,
        status,
        started_location_latitude,
        started_location_longitude
      ) values (
        target_event_id,
        current_driver.id,
        auth.uid(),
        now(),
        'active',
        current_location.latitude,
        current_location.longitude
      )
      returning * into current_shift;
    exception
      when unique_violation then
        select *
        into current_shift
        from public.driver_shifts shift
        where shift.event_id = target_event_id
          and shift.driver_id = current_driver.id
          and shift.status = 'active';
    end;
  end if;

  update public.drivers
  set
    shift_started_at = current_shift.started_at,
    shift_ends_at = null,
    status = case
      when active_incident_id is null then 'available'::public.driver_status
      else 'incident'::public.driver_status
    end
  where id = current_driver.id
    and event_id = target_event_id;

  return current_shift;
end;
$$;

create or replace function public.end_driver_shift(target_event_id uuid)
returns public.driver_shifts
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_driver public.drivers%rowtype;
  current_location public.driver_locations%rowtype;
  current_shift public.driver_shifts%rowtype;
  ended_timestamp timestamptz;
begin
  if auth.uid() is null then
    raise exception 'authentication_required';
  end if;

  select driver.*
  into current_driver
  from public.drivers driver
  join public.event_memberships membership
    on membership.event_id = driver.event_id
   and membership.user_id = driver.user_id
  where driver.event_id = target_event_id
    and driver.user_id = auth.uid()
    and membership.role = 'driver'
    and membership.status = 'active'
  for update of driver;

  if current_driver.id is null then
    raise exception 'active_driver_membership_required';
  end if;

  select *
  into current_shift
  from public.driver_shifts shift
  where shift.event_id = target_event_id
    and shift.driver_id = current_driver.id
    and shift.status = 'active'
  for update;

  if current_shift.id is null then
    select *
    into current_shift
    from public.driver_shifts shift
    where shift.event_id = target_event_id
      and shift.driver_id = current_driver.id
      and shift.status = 'completed'
    order by shift.ended_at desc
    limit 1;

    if current_shift.id is null then
      raise exception 'no_active_shift';
    end if;

    return current_shift;
  end if;

  if exists (
    select 1
    from public.transfers transfer
    where transfer.event_id = target_event_id
      and transfer.assigned_driver_id = current_driver.id
      and transfer.status in (
        'assigned',
        'confirmed',
        'driver_en_route',
        'driver_arrived',
        'passenger_on_board',
        'in_progress'
      )
  ) then
    raise exception 'active_transfer_exists';
  end if;

  select *
  into current_location
  from public.driver_locations location
  where location.event_id = target_event_id
    and location.driver_id = current_driver.id;

  ended_timestamp := now();

  update public.driver_shifts
  set
    ended_at = ended_timestamp,
    duration_seconds = greatest(
      0,
      floor(extract(epoch from (ended_timestamp - started_at)))::bigint
    ),
    status = 'completed',
    ended_location_latitude = current_location.latitude,
    ended_location_longitude = current_location.longitude
  where id = current_shift.id
  returning * into current_shift;

  update public.drivers
  set
    shift_ends_at = ended_timestamp,
    standby_location_id = null,
    standby_mode = 'general_availability',
    status = 'off_shift'
  where id = current_driver.id
    and event_id = target_event_id;

  return current_shift;
end;
$$;

revoke all on function public.start_driver_shift(uuid)
from public, anon;
revoke all on function public.end_driver_shift(uuid)
from public, anon;

grant execute on function public.start_driver_shift(uuid) to authenticated;
grant execute on function public.end_driver_shift(uuid) to authenticated;

-- Keep the final automatic claim protected if a driver ends their shift after
-- candidates were calculated but before the assignment transaction commits.
create or replace function public.claim_automatic_transfer_assignment(
  target_transfer_id uuid,
  target_event_id uuid,
  target_driver_id uuid,
  target_vehicle_id uuid,
  target_assignment_type public.assignment_type,
  target_estimated_pickup_at timestamptz,
  target_estimated_arrival_at timestamptz,
  target_assignment_score numeric,
  target_assignment_metadata jsonb,
  target_routing_provider text,
  target_routing_distance_meters integer,
  target_routing_duration_seconds integer,
  target_required_capacity integer
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  transfer_row public.transfers%rowtype;
  driver_row public.drivers%rowtype;
  vehicle_row public.vehicles%rowtype;
begin
  perform pg_advisory_xact_lock(
    hashtextextended(target_event_id::text || ':' || target_driver_id::text, 0)
  );

  select *
  into transfer_row
  from public.transfers
  where id = target_transfer_id
    and event_id = target_event_id
  for update;

  if not found
    or transfer_row.status not in ('requested', 'assigning', 'needs_attention')
    or transfer_row.assigned_driver_id is not null then
    return false;
  end if;

  select *
  into driver_row
  from public.drivers
  where id = target_driver_id
    and event_id = target_event_id
  for update;

  if not found
    or driver_row.assigned_vehicle_id is distinct from target_vehicle_id
    or driver_row.active_incident_id is not null
    or driver_row.status in ('off_shift', 'break', 'incident', 'offline')
    or not exists (
      select 1
      from public.driver_shifts shift
      where shift.event_id = target_event_id
        and shift.driver_id = target_driver_id
        and shift.status = 'active'
        and shift.started_at <= transfer_row.requested_pickup_at
    )
    or not exists (
      select 1
      from public.event_memberships
      where event_id = target_event_id
        and user_id = driver_row.user_id
        and role = 'driver'
        and status = 'active'
    )
    or not exists (
      select 1
      from public.driver_locations
      where event_id = target_event_id
        and driver_id = target_driver_id
        and recorded_at >= now() - interval '10 minutes'
    ) then
    return false;
  end if;

  select *
  into vehicle_row
  from public.vehicles
  where id = target_vehicle_id
    and event_id = target_event_id
  for update;

  if not found
    or vehicle_row.status in ('maintenance', 'out_of_service')
    or vehicle_row.capacity < target_required_capacity
    or (
      vehicle_row.current_driver_id is not null
      and vehicle_row.current_driver_id <> target_driver_id
    ) then
    return false;
  end if;

  if exists (
    select 1
    from public.transfers scheduled
    where scheduled.id <> target_transfer_id
      and scheduled.event_id = target_event_id
      and scheduled.assigned_driver_id = target_driver_id
      and scheduled.status in (
        'assigned',
        'confirmed',
        'driver_en_route',
        'driver_arrived',
        'passenger_on_board',
        'in_progress'
      )
      and scheduled.requested_pickup_at
        < target_estimated_arrival_at + interval '10 minutes'
      and coalesce(
        scheduled.estimated_arrival_at,
        scheduled.requested_pickup_at + interval '60 minutes'
      ) + interval '10 minutes' > transfer_row.requested_pickup_at
  ) then
    return false;
  end if;

  update public.transfers
  set
    assigned_driver_id = target_driver_id,
    assigned_vehicle_id = target_vehicle_id,
    assignment_type = target_assignment_type,
    assignment_score = target_assignment_score,
    assignment_metadata = coalesce(target_assignment_metadata, '{}'::jsonb),
    estimated_pickup_at = target_estimated_pickup_at,
    estimated_arrival_at = target_estimated_arrival_at,
    reassignment_reason = null,
    routing_provider = target_routing_provider,
    routing_distance_meters = target_routing_distance_meters,
    routing_duration_seconds = target_routing_duration_seconds,
    status = 'assigned'
  where id = target_transfer_id;

  update public.drivers
  set
    status = case
      when status in ('available', 'standby') then 'reserved'::public.driver_status
      else status
    end
  where id = target_driver_id;

  update public.vehicles
  set
    current_driver_id = target_driver_id,
    status = case
      when status = 'available' then 'assigned'::public.vehicle_status
      else status
    end
  where id = target_vehicle_id;

  return true;
end;
$$;

revoke all on function public.claim_automatic_transfer_assignment(
  uuid,
  uuid,
  uuid,
  uuid,
  public.assignment_type,
  timestamptz,
  timestamptz,
  numeric,
  jsonb,
  text,
  integer,
  integer,
  integer
) from public, anon, authenticated;

grant execute on function public.claim_automatic_transfer_assignment(
  uuid,
  uuid,
  uuid,
  uuid,
  public.assignment_type,
  timestamptz,
  timestamptz,
  numeric,
  jsonb,
  text,
  integer,
  integer,
  integer
) to service_role;

do $$
begin
  alter publication supabase_realtime add table public.driver_shifts;
exception
  when duplicate_object then null;
end;
$$;
