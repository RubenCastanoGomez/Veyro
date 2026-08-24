create or replace function public.enqueue_mobile_client_coordinator_transfer_notifications()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  client_kind text;
  coordinator_kind text;
  coordinator_user uuid;
begin
  if tg_op = 'INSERT' then
    client_kind := 'transfer_created';
    coordinator_kind := 'new_request';
  elsif old.status is distinct from new.status then
    client_kind := case new.status
      when 'assigned' then 'driver_assigned'
      when 'driver_en_route' then 'driver_en_route'
      when 'driver_arrived' then 'driver_arrived'
      when 'completed' then 'transfer_completed'
      when 'cancelled' then 'transfer_cancelled'
      when 'rejected' then 'transfer_rejected'
      else 'transfer_updated'
    end;
    if new.status = 'needs_attention' then
      coordinator_kind := 'needs_attention';
    end if;
  elsif old.assigned_driver_id is distinct from new.assigned_driver_id then
    client_kind := 'driver_assigned';
  elsif old.assigned_vehicle_id is distinct from new.assigned_vehicle_id then
    client_kind := 'vehicle_changed';
  elsif old.requested_pickup_at is distinct from new.requested_pickup_at then
    client_kind := 'pickup_time_changed';
  elsif old.notes is distinct from new.notes then
    client_kind := 'transfer_notes_updated';
  end if;

  if client_kind is not null then
    insert into public.notification_outbox (
      event_id, target_user_id, notification_type, entity_type, entity_id,
      dedupe_key, title_key, body_key, data
    ) values (
      new.event_id, new.client_id, client_kind, 'transfer', new.id,
      'client-transfer:' || new.id::text || ':' || client_kind || ':' || extract(epoch from new.updated_at)::text,
      'mobile.push.' || client_kind || '.title',
      'mobile.push.' || client_kind || '.body',
      jsonb_build_object('transferId', new.id, 'eventId', new.event_id, 'role', 'client')
    ) on conflict (dedupe_key) do nothing;
  end if;

  if coordinator_kind is not null then
    for coordinator_user in
      select membership.user_id
      from public.event_memberships membership
      where membership.event_id = new.event_id
        and membership.role = 'coordinator'
        and membership.status = 'active'
    loop
      insert into public.notification_outbox (
        event_id, target_user_id, notification_type, entity_type, entity_id,
        dedupe_key, title_key, body_key, data
      ) values (
        new.event_id, coordinator_user, coordinator_kind, 'transfer', new.id,
        'coordinator-transfer:' || new.id::text || ':' || coordinator_kind || ':' || coordinator_user::text || ':' || extract(epoch from new.updated_at)::text,
        'mobile.push.' || coordinator_kind || '.title',
        'mobile.push.' || coordinator_kind || '.body',
        jsonb_build_object('transferId', new.id, 'eventId', new.event_id, 'role', 'coordinator')
      ) on conflict (dedupe_key) do nothing;
    end loop;
  end if;
  return new;
end;
$$;

drop trigger if exists transfers_enqueue_mobile_client_coordinator_notifications on public.transfers;
create trigger transfers_enqueue_mobile_client_coordinator_notifications
after insert or update of assigned_driver_id, assigned_vehicle_id, requested_pickup_at, notes, status
on public.transfers
for each row execute function public.enqueue_mobile_client_coordinator_transfer_notifications();

create or replace function public.enqueue_mobile_coordinator_incident_notification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  coordinator_user uuid;
  notification_kind text;
begin
  notification_kind := case when tg_op = 'INSERT' then 'incident_opened' else 'incident_updated' end;
  for coordinator_user in
    select membership.user_id
    from public.event_memberships membership
    where membership.event_id = new.event_id
      and membership.role = 'coordinator'
      and membership.status = 'active'
  loop
    insert into public.notification_outbox (
      event_id, target_user_id, notification_type, entity_type, entity_id,
      dedupe_key, title_key, body_key, data
    ) values (
      new.event_id, coordinator_user, notification_kind, 'incident', new.id,
      'coordinator-incident:' || new.id::text || ':' || notification_kind || ':' || coordinator_user::text || ':' || extract(epoch from coalesce(new.resolved_at, new.created_at))::text,
      'mobile.push.' || notification_kind || '.title',
      'mobile.push.' || notification_kind || '.body',
      jsonb_build_object('incidentId', new.id, 'eventId', new.event_id, 'role', 'coordinator')
    ) on conflict (dedupe_key) do nothing;
  end loop;
  return new;
end;
$$;

drop trigger if exists incidents_enqueue_mobile_coordinator_notification on public.incidents;
create trigger incidents_enqueue_mobile_coordinator_notification
after insert or update of status
on public.incidents
for each row execute function public.enqueue_mobile_coordinator_incident_notification();

revoke all on function public.enqueue_mobile_client_coordinator_transfer_notifications()
from public, anon, authenticated;
revoke all on function public.enqueue_mobile_coordinator_incident_notification()
from public, anon, authenticated;
