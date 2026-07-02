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
  select *
  into current_transfer
  from public.transfers
  where id = target_transfer_id
  for update;

  if current_transfer.id is null then
    raise exception 'Transfer not found.';
  end if;

  select *
  into current_driver
  from public.drivers
  where id = current_transfer.assigned_driver_id
    and user_id = auth.uid()
  for update;

  if current_driver.id is null then
    raise exception 'Only the assigned driver can update this transfer.';
  end if;

  if next_status = 'confirmed' and current_transfer.status = 'assigned' then
    next_driver_status := 'reserved';
    next_event_type := 'driver_confirmed';
  elsif next_status = 'driver_en_route' and current_transfer.status in ('assigned', 'confirmed') then
    next_driver_status := 'en_route_to_pickup';
    next_event_type := 'driver_en_route';
  elsif next_status = 'driver_arrived' and current_transfer.status = 'driver_en_route' then
    next_driver_status := 'waiting';
    next_event_type := 'driver_arrived';
  elsif next_status = 'passenger_on_board' and current_transfer.status = 'driver_arrived' then
    next_driver_status := 'transporting';
    next_event_type := 'passenger_on_board';
  elsif next_status = 'completed' and current_transfer.status in ('passenger_on_board', 'in_progress') then
    next_driver_status := 'available';
    next_event_type := 'transfer_completed';
  else
    raise exception 'Invalid transfer status transition from % to %.', current_transfer.status, next_status;
  end if;

  update public.transfers
  set
    status = next_status,
    updated_at = now()
  where id = current_transfer.id
  returning * into current_transfer;

  update public.drivers
  set status = next_driver_status
  where id = current_driver.id;

  if current_transfer.assigned_vehicle_id is not null then
    update public.vehicles
    set status = case
      when next_status in ('passenger_on_board') then 'in_service'::public.vehicle_status
      when next_status = 'completed' then 'assigned'::public.vehicle_status
      else status
    end
    where id = current_transfer.assigned_vehicle_id;
  end if;

  insert into public.transfer_events (
    transfer_id,
    event_type,
    actor_user_id,
    metadata
  )
  values (
    current_transfer.id,
    next_event_type,
    auth.uid(),
    jsonb_build_object('next_status', next_status)
  );

  return current_transfer;
end;
$$;

grant execute on function public.driver_update_transfer_status(uuid, public.transfer_status) to authenticated;
