create or replace function public.release_idle_driver_after_transfer_terminal()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status not in ('completed', 'cancelled', 'rejected', 'no_show')
    or new.status is not distinct from old.status
    or new.assigned_driver_id is null then
    return new;
  end if;

  update public.drivers driver
  set status = 'available'
  where driver.id = new.assigned_driver_id
    and driver.event_id = new.event_id
    and driver.status = 'reserved'
    and exists (
      select 1
      from public.driver_shifts shift
      where shift.event_id = new.event_id
        and shift.driver_id = new.assigned_driver_id
        and shift.status = 'active'
    )
    and not exists (
      select 1
      from public.transfers other_transfer
      where other_transfer.event_id = new.event_id
        and other_transfer.assigned_driver_id = new.assigned_driver_id
        and other_transfer.id <> new.id
        and other_transfer.status in (
          'assigned',
          'confirmed',
          'driver_en_route',
          'driver_arrived',
          'passenger_on_board',
          'in_progress'
        )
    );

  return new;
end;
$$;

revoke all on function public.release_idle_driver_after_transfer_terminal()
from public, anon, authenticated;

drop trigger if exists transfers_release_idle_driver_after_terminal
on public.transfers;

create trigger transfers_release_idle_driver_after_terminal
after update of status on public.transfers
for each row
execute function public.release_idle_driver_after_transfer_terminal();

update public.drivers driver
set status = 'available'
where driver.status = 'reserved'
  and exists (
    select 1
    from public.driver_shifts shift
    where shift.event_id = driver.event_id
      and shift.driver_id = driver.id
      and shift.status = 'active'
  )
  and not exists (
    select 1
    from public.transfers transfer
    where transfer.event_id = driver.event_id
      and transfer.assigned_driver_id = driver.id
      and transfer.status in (
        'assigned',
        'confirmed',
        'driver_en_route',
        'driver_arrived',
        'passenger_on_board',
        'in_progress'
      )
  );
