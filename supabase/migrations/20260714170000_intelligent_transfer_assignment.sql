-- Persist automatic-assignment decisions and claim a driver atomically.

alter table public.transfers
  add column if not exists assignment_score numeric(10, 2),
  add column if not exists assignment_metadata jsonb not null default '{}'::jsonb,
  add column if not exists routing_provider text,
  add column if not exists routing_distance_meters integer,
  add column if not exists routing_duration_seconds integer;

alter table public.transfers
  drop constraint if exists transfers_assignment_score_check,
  drop constraint if exists transfers_routing_distance_check,
  drop constraint if exists transfers_routing_duration_check;

alter table public.transfers
  add constraint transfers_assignment_score_check
    check (assignment_score is null or assignment_score >= 0),
  add constraint transfers_routing_distance_check
    check (routing_distance_meters is null or routing_distance_meters >= 0),
  add constraint transfers_routing_duration_check
    check (routing_duration_seconds is null or routing_duration_seconds >= 0);

create index if not exists transfers_driver_schedule_idx
on public.transfers(assigned_driver_id, requested_pickup_at, estimated_arrival_at)
where assigned_driver_id is not null
  and status in (
    'assigned',
    'confirmed',
    'driver_en_route',
    'driver_arrived',
    'passenger_on_board',
    'in_progress'
  );
 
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
  -- Serialize all automatic claims for one event/driver pair, including claims
  -- for different transfer rows arriving at the same time.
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
    or driver_row.shift_started_at is null
    or driver_row.shift_started_at > transfer_row.requested_pickup_at
    or (
      driver_row.shift_ends_at is not null
      and driver_row.shift_ends_at < target_estimated_arrival_at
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
