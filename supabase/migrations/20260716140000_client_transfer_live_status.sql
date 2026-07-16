-- Add idempotent driver-arrival metadata and client delivery state.

alter table public.transfers
  add column if not exists driver_arrived_at timestamptz,
  add column if not exists client_driver_ready_notification_status text,
  add column if not exists client_driver_ready_notified_at timestamptz,
  add column if not exists client_driver_ready_notification_error text;

alter table public.transfers
  drop constraint if exists transfers_client_driver_ready_notification_status_check;

alter table public.transfers
  add constraint transfers_client_driver_ready_notification_status_check check (
    client_driver_ready_notification_status is null
    or client_driver_ready_notification_status in (
      'pending',
      'sending',
      'sent',
      'failed',
      'not_configured'
    )
  );

update public.transfers
set
  driver_arrived_at = coalesce(driver_arrived_at, updated_at),
  client_driver_ready_notification_status = coalesce(
    client_driver_ready_notification_status,
    'not_configured'
  )
where status = 'driver_arrived';

create index if not exists transfers_driver_arrived_at_idx
on public.transfers(event_id, driver_arrived_at desc)
where driver_arrived_at is not null;

create or replace function public.driver_update_transfer_status(
  target_transfer_id uuid,
  next_status public.transfer_status
)
returns public.transfers
language plpgsql
security definer
set search_path = public
as $$
declare
  current_transfer public.transfers;
  current_driver public.drivers;
  next_driver_status public.driver_status;
  next_event_type public.transfer_event_type;
begin
  if auth.uid() is null then
    raise exception 'authentication_required';
  end if;

  select *
  into current_transfer
  from public.transfers
  where id = target_transfer_id
  for update;

  if current_transfer.id is null then
    raise exception 'transfer_not_found';
  end if;

  select *
  into current_driver
  from public.drivers
  where id = current_transfer.assigned_driver_id
    and event_id = current_transfer.event_id
    and user_id = auth.uid()
  for update;

  if current_driver.id is null then
    raise exception 'assigned_driver_required';
  end if;

  if not exists (
    select 1
    from public.event_memberships membership
    where membership.event_id = current_transfer.event_id
      and membership.user_id = auth.uid()
      and membership.role = 'driver'
      and membership.status = 'active'
  ) then
    raise exception 'active_driver_membership_required';
  end if;

  -- A repeated arrival request is a successful no-op. It does not create
  -- another transfer event or reset the notification delivery state.
  if next_status = 'driver_arrived'
    and current_transfer.status = 'driver_arrived' then
    return current_transfer;
  end if;

  if next_status = 'confirmed' and current_transfer.status = 'assigned' then
    next_driver_status := 'reserved';
    next_event_type := 'driver_confirmed';
  elsif next_status = 'driver_en_route'
    and current_transfer.status in ('assigned', 'confirmed') then
    next_driver_status := 'en_route_to_pickup';
    next_event_type := 'driver_en_route';
  elsif next_status = 'driver_arrived'
    and current_transfer.status = 'driver_en_route' then
    next_driver_status := 'waiting';
    next_event_type := 'driver_arrived';
  elsif next_status = 'passenger_on_board'
    and current_transfer.status = 'driver_arrived' then
    next_driver_status := 'transporting';
    next_event_type := 'passenger_on_board';
  elsif next_status = 'completed'
    and current_transfer.status in ('passenger_on_board', 'in_progress') then
    next_driver_status := 'available';
    next_event_type := 'transfer_completed';
  else
    raise exception 'invalid_transfer_status_transition';
  end if;

  update public.transfers
  set
    status = next_status,
    driver_arrived_at = case
      when next_status = 'driver_arrived'
        then coalesce(driver_arrived_at, now())
      else driver_arrived_at
    end,
    client_driver_ready_notification_status = case
      when next_status = 'driver_arrived'
        then coalesce(client_driver_ready_notification_status, 'pending')
      else client_driver_ready_notification_status
    end,
    client_driver_ready_notification_error = case
      when next_status = 'driver_arrived' then null
      else client_driver_ready_notification_error
    end,
    updated_at = now()
  where id = current_transfer.id
  returning * into current_transfer;

  update public.drivers
  set status = next_driver_status
  where id = current_driver.id;

  if current_transfer.assigned_vehicle_id is not null then
    update public.vehicles
    set status = case
      when next_status = 'passenger_on_board'
        then 'in_service'::public.vehicle_status
      when next_status = 'completed'
        then 'assigned'::public.vehicle_status
      else status
    end
    where id = current_transfer.assigned_vehicle_id
      and event_id = current_transfer.event_id;
  end if;

  insert into public.transfer_events (
    transfer_id,
    event_type,
    actor_user_id,
    metadata
  ) values (
    current_transfer.id,
    next_event_type,
    auth.uid(),
    jsonb_build_object('next_status', next_status)
  );

  return current_transfer;
end;
$$;

revoke all on function public.driver_update_transfer_status(uuid, public.transfer_status)
from public, anon;

grant execute on function public.driver_update_transfer_status(uuid, public.transfer_status)
to authenticated;
