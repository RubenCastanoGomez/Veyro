-- Secure mobile Driver operations: current-location replay protection,
-- idempotent commands and a privacy-preserving push outbox.

alter table public.driver_shifts
  add column if not exists tracking_installation_id uuid,
  add column if not exists tracking_last_sequence bigint,
  add column if not exists tracking_started_at timestamptz;

alter table public.driver_locations
  add column if not exists heading_degrees numeric(6, 2),
  add column if not exists speed_mps numeric(8, 3),
  add column if not exists source text,
  add column if not exists installation_id uuid,
  add column if not exists sequence bigint;

alter table public.driver_locations
  drop constraint if exists driver_locations_heading_check,
  drop constraint if exists driver_locations_speed_check,
  drop constraint if exists driver_locations_source_check,
  drop constraint if exists driver_locations_sequence_check;

alter table public.driver_locations
  add constraint driver_locations_heading_check check (
    heading_degrees is null or heading_degrees between 0 and 360
  ),
  add constraint driver_locations_speed_check check (
    speed_mps is null or speed_mps between 0 and 200
  ),
  add constraint driver_locations_source_check check (
    source is null or source in ('foreground', 'background')
  ),
  add constraint driver_locations_sequence_check check (
    sequence is null or sequence > 0
  );

create table if not exists public.mobile_driver_command_receipts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  command_type text not null,
  idempotency_key uuid not null,
  entity_id uuid,
  response jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (user_id, idempotency_key)
);

create table if not exists public.device_installations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  installation_id uuid not null,
  platform text not null check (platform in ('android', 'ios')),
  expo_push_token text,
  app_version text not null,
  locale text not null default 'en' check (locale in ('en', 'es')),
  enabled boolean not null default true,
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, installation_id)
);

create unique index if not exists device_installations_push_token_idx
on public.device_installations(expo_push_token)
where expo_push_token is not null and enabled = true;

create index if not exists mobile_driver_command_receipts_event_idx
on public.mobile_driver_command_receipts(event_id, created_at desc);

create index if not exists mobile_driver_command_receipts_entity_idx
on public.mobile_driver_command_receipts(entity_id)
where entity_id is not null;

create index if not exists device_installations_user_enabled_idx
on public.device_installations(user_id, enabled);

create table if not exists public.notification_preferences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  driver_updates_enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, event_id)
);

create table if not exists public.notification_outbox (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  target_user_id uuid not null references auth.users(id) on delete cascade,
  notification_type text not null,
  entity_type text not null,
  entity_id uuid not null,
  dedupe_key text not null unique,
  title_key text not null,
  body_key text not null,
  data jsonb not null default '{}'::jsonb,
  status text not null default 'pending' check (
    status in ('pending', 'processing', 'sent', 'failed')
  ),
  attempt_count integer not null default 0 check (attempt_count >= 0),
  available_at timestamptz not null default now(),
  processed_at timestamptz,
  last_error_code text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists notification_preferences_event_idx
on public.notification_preferences(event_id);

create index if not exists notification_outbox_pending_idx
on public.notification_outbox(available_at, created_at)
where status in ('pending', 'failed');

create index if not exists notification_outbox_event_idx
on public.notification_outbox(event_id);

create index if not exists notification_outbox_target_user_idx
on public.notification_outbox(target_user_id, created_at desc);

create index if not exists notification_outbox_entity_idx
on public.notification_outbox(entity_type, entity_id);

create table if not exists public.notification_deliveries (
  id uuid primary key default gen_random_uuid(),
  outbox_id uuid not null references public.notification_outbox(id) on delete cascade,
  installation_id uuid references public.device_installations(id) on delete set null,
  provider text not null default 'expo',
  provider_receipt_id text,
  status text not null check (status in ('queued', 'sent', 'failed', 'invalid_token')),
  error_code text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (outbox_id, installation_id)
);

create index if not exists notification_deliveries_installation_idx
on public.notification_deliveries(installation_id)
where installation_id is not null;

drop trigger if exists device_installations_set_updated_at on public.device_installations;
create trigger device_installations_set_updated_at
before update on public.device_installations
for each row execute function public.set_updated_at();

drop trigger if exists notification_preferences_set_updated_at on public.notification_preferences;
create trigger notification_preferences_set_updated_at
before update on public.notification_preferences
for each row execute function public.set_updated_at();

drop trigger if exists notification_outbox_set_updated_at on public.notification_outbox;
create trigger notification_outbox_set_updated_at
before update on public.notification_outbox
for each row execute function public.set_updated_at();

drop trigger if exists notification_deliveries_set_updated_at on public.notification_deliveries;
create trigger notification_deliveries_set_updated_at
before update on public.notification_deliveries
for each row execute function public.set_updated_at();

alter table public.mobile_driver_command_receipts enable row level security;
alter table public.device_installations enable row level security;
alter table public.notification_preferences enable row level security;
alter table public.notification_outbox enable row level security;
alter table public.notification_deliveries enable row level security;

revoke all on table public.mobile_driver_command_receipts from public, anon, authenticated;
revoke all on table public.device_installations from public, anon, authenticated;
revoke all on table public.notification_preferences from public, anon, authenticated;
revoke all on table public.notification_outbox from public, anon, authenticated;
revoke all on table public.notification_deliveries from public, anon, authenticated;

grant select, insert, update, delete on table public.notification_preferences to authenticated;
grant all on table public.mobile_driver_command_receipts to service_role;
grant all on table public.device_installations to service_role;
grant all on table public.notification_preferences to service_role;
grant all on table public.notification_outbox to service_role;
grant all on table public.notification_deliveries to service_role;

create policy "Users manage their own device installations"
on public.device_installations for all
to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

create policy "Users manage their own notification preferences"
on public.notification_preferences for all
to authenticated
using (
  user_id = (select auth.uid())
  and public.is_event_member(event_id)
)
with check (
  user_id = (select auth.uid())
  and public.is_event_member(event_id)
);

create or replace function public.register_mobile_device_installation(
  target_installation_id uuid,
  target_platform text,
  target_expo_push_token text,
  target_app_version text,
  target_locale text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  installation public.device_installations%rowtype;
begin
  if auth.uid() is null then raise exception 'authentication_required'; end if;
  if target_installation_id is null then raise exception 'installation_required'; end if;
  if target_platform not in ('android', 'ios') then raise exception 'invalid_platform'; end if;
  if target_expo_push_token is null
    or char_length(target_expo_push_token) > 512
    or target_expo_push_token !~ '^(Expo|Exponent)PushToken\[[^]]+\]$' then
    raise exception 'invalid_push_token';
  end if;
  if target_app_version is null or char_length(target_app_version) > 50 then
    raise exception 'invalid_app_version';
  end if;
  if target_locale not in ('en', 'es') then raise exception 'invalid_locale'; end if;

  perform pg_advisory_xact_lock(hashtextextended(target_expo_push_token, 0));
  update public.device_installations
  set enabled = false, expo_push_token = null
  where expo_push_token = target_expo_push_token
    and user_id <> auth.uid();

  insert into public.device_installations (
    user_id, installation_id, platform, expo_push_token, app_version,
    locale, enabled, last_seen_at
  ) values (
    auth.uid(), target_installation_id, target_platform,
    target_expo_push_token, target_app_version, target_locale, true, now()
  )
  on conflict (user_id, installation_id) do update set
    platform = excluded.platform,
    expo_push_token = excluded.expo_push_token,
    app_version = excluded.app_version,
    locale = excluded.locale,
    enabled = true,
    last_seen_at = now()
  returning * into installation;

  return jsonb_build_object(
    'registered', true,
    'installationId', installation.installation_id
  );
end;
$$;

create or replace function public.disable_mobile_device_installation(
  target_installation_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'authentication_required'; end if;
  if target_installation_id is null then raise exception 'installation_required'; end if;

  update public.device_installations
  set enabled = false, expo_push_token = null, last_seen_at = now()
  where user_id = auth.uid()
    and installation_id = target_installation_id;
  return found;
end;
$$;

create or replace function public.update_current_driver_location(
  target_event_id uuid,
  target_installation_id uuid,
  target_sequence bigint,
  target_latitude double precision,
  target_longitude double precision,
  target_accuracy_meters double precision,
  target_heading_degrees double precision,
  target_speed_mps double precision,
  target_recorded_at timestamptz,
  target_source text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_driver public.drivers%rowtype;
  current_shift public.driver_shifts%rowtype;
begin
  if auth.uid() is null then raise exception 'authentication_required'; end if;
  if target_installation_id is null then raise exception 'installation_required'; end if;
  if target_sequence is null or target_sequence <= 0 then raise exception 'invalid_sequence'; end if;
  if target_latitude is null or target_longitude is null
    or target_latitude not between -90 and 90
    or target_longitude not between -180 and 180 then
    raise exception 'invalid_coordinates';
  end if;
  if target_accuracy_meters is not null
    and (target_accuracy_meters < 0 or target_accuracy_meters > 100000) then
    raise exception 'invalid_accuracy';
  end if;
  if target_heading_degrees is not null
    and (target_heading_degrees < 0 or target_heading_degrees > 360) then
    raise exception 'invalid_heading';
  end if;
  if target_speed_mps is not null
    and (target_speed_mps < 0 or target_speed_mps > 200) then
    raise exception 'invalid_speed';
  end if;
  if target_source is null or target_source not in ('foreground', 'background') then
    raise exception 'invalid_location_source';
  end if;
  if target_recorded_at is null then raise exception 'recorded_at_required'; end if;
  if target_recorded_at > now() + interval '2 minutes' then
    raise exception 'location_timestamp_in_future';
  end if;
  if target_recorded_at < now() - interval '5 minutes' then
    raise exception 'location_timestamp_expired';
  end if;

  select driver.* into current_driver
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

  select shift.* into current_shift
  from public.driver_shifts shift
  where shift.event_id = target_event_id
    and shift.driver_id = current_driver.id
    and shift.status = 'active'
  for update;

  if current_shift.id is null then raise exception 'active_shift_required'; end if;

  if current_shift.tracking_installation_id is null then
    update public.driver_shifts
    set tracking_installation_id = target_installation_id,
        tracking_started_at = now(),
        tracking_last_sequence = 0
    where id = current_shift.id
    returning * into current_shift;
  elsif current_shift.tracking_installation_id <> target_installation_id then
    raise exception 'tracking_installation_conflict';
  end if;

  if coalesce(current_shift.tracking_last_sequence, 0) >= target_sequence then
    raise exception 'location_sequence_replayed';
  end if;

  insert into public.driver_locations (
    event_id, driver_id, latitude, longitude, accuracy_meters,
    heading_degrees, speed_mps, source, installation_id, sequence,
    recorded_at, updated_at
  ) values (
    target_event_id, current_driver.id, target_latitude, target_longitude,
    target_accuracy_meters, target_heading_degrees, target_speed_mps,
    target_source, target_installation_id, target_sequence,
    target_recorded_at, now()
  )
  on conflict (event_id, driver_id) do update set
    latitude = excluded.latitude,
    longitude = excluded.longitude,
    accuracy_meters = excluded.accuracy_meters,
    heading_degrees = excluded.heading_degrees,
    speed_mps = excluded.speed_mps,
    source = excluded.source,
    installation_id = excluded.installation_id,
    sequence = excluded.sequence,
    recorded_at = excluded.recorded_at,
    updated_at = now();

  update public.driver_shifts
  set tracking_last_sequence = target_sequence
  where id = current_shift.id;

  return jsonb_build_object(
    'accepted', true,
    'driverId', current_driver.id,
    'eventId', target_event_id,
    'recordedAt', target_recorded_at,
    'sequence', target_sequence
  );
end;
$$;

create or replace function public.mobile_driver_transition_transfer(
  target_event_id uuid,
  target_transfer_id uuid,
  expected_status public.transfer_status,
  next_status public.transfer_status,
  target_idempotency_key uuid
)
returns public.transfers
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_transfer public.transfers%rowtype;
  transitioned_transfer public.transfers%rowtype;
  receipt public.mobile_driver_command_receipts%rowtype;
begin
  if auth.uid() is null then raise exception 'authentication_required'; end if;
  if target_idempotency_key is null then raise exception 'idempotency_key_required'; end if;

  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text || target_idempotency_key::text, 0));

  select command.* into receipt
  from public.mobile_driver_command_receipts command
  where command.user_id = auth.uid()
    and command.idempotency_key = target_idempotency_key;

  if receipt.id is not null then
    if receipt.command_type <> 'transfer_transition'
      or receipt.event_id <> target_event_id
      or receipt.entity_id <> target_transfer_id
      or receipt.response ->> 'expected_status' is distinct from expected_status::text
      or receipt.response ->> 'next_status' is distinct from next_status::text then
      raise exception 'idempotency_key_conflict';
    end if;
    select transfer.* into transitioned_transfer
    from public.transfers transfer
    where transfer.id = receipt.entity_id;
    return transitioned_transfer;
  end if;

  select transfer.* into current_transfer
  from public.transfers transfer
  join public.drivers driver on driver.id = transfer.assigned_driver_id
  where transfer.id = target_transfer_id
    and transfer.event_id = target_event_id
    and driver.event_id = target_event_id
    and driver.user_id = auth.uid()
  for update of transfer;

  if current_transfer.id is null then raise exception 'assigned_transfer_required'; end if;
  if not exists (
    select 1 from public.event_memberships membership
    where membership.event_id = target_event_id
      and membership.user_id = auth.uid()
      and membership.role = 'driver'
      and membership.status = 'active'
  ) then raise exception 'active_driver_membership_required'; end if;
  if not exists (
    select 1 from public.driver_shifts shift
    where shift.event_id = target_event_id
      and shift.driver_id = current_transfer.assigned_driver_id
      and shift.status = 'active'
  ) then raise exception 'active_shift_required'; end if;

  if current_transfer.status = next_status then
    transitioned_transfer := current_transfer;
  else
    if current_transfer.status <> expected_status then
      raise exception 'transfer_state_conflict';
    end if;
    select * into transitioned_transfer
    from public.driver_update_transfer_status(target_transfer_id, next_status);
  end if;

  insert into public.mobile_driver_command_receipts (
    user_id, event_id, command_type, idempotency_key, entity_id, response
  ) values (
    auth.uid(), target_event_id, 'transfer_transition', target_idempotency_key,
    transitioned_transfer.id,
    jsonb_build_object(
      'status', transitioned_transfer.status,
      'expected_status', expected_status,
      'next_status', next_status
    )
  );

  return transitioned_transfer;
end;
$$;

create or replace function public.mobile_driver_create_incident(
  target_event_id uuid,
  target_transfer_id uuid,
  target_type text,
  target_description text,
  target_idempotency_key uuid
)
returns public.incidents
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_driver public.drivers%rowtype;
  current_incident public.incidents%rowtype;
  receipt public.mobile_driver_command_receipts%rowtype;
begin
  if auth.uid() is null then raise exception 'authentication_required'; end if;
  if target_idempotency_key is null then raise exception 'idempotency_key_required'; end if;
  if target_type not in ('delay', 'vehicle_issue', 'route_issue', 'passenger_issue', 'medical', 'other') then
    raise exception 'invalid_incident_type';
  end if;
  if char_length(trim(target_description)) < 8 or char_length(target_description) > 1000 then
    raise exception 'invalid_incident_description';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text || target_idempotency_key::text, 0));
  select command.* into receipt
  from public.mobile_driver_command_receipts command
  where command.user_id = auth.uid()
    and command.idempotency_key = target_idempotency_key;
  if receipt.id is not null then
    if receipt.command_type <> 'incident_create'
      or receipt.event_id <> target_event_id
      or receipt.response ->> 'transfer_id' is distinct from target_transfer_id::text
      or receipt.response ->> 'type' is distinct from target_type
      or receipt.response ->> 'description' is distinct from trim(target_description) then
      raise exception 'idempotency_key_conflict';
    end if;
    select incident.* into current_incident
    from public.incidents incident where incident.id = receipt.entity_id;
    return current_incident;
  end if;

  select driver.* into current_driver
  from public.drivers driver
  join public.event_memberships membership
    on membership.event_id = driver.event_id
   and membership.user_id = driver.user_id
  where driver.event_id = target_event_id
    and driver.user_id = auth.uid()
    and membership.role = 'driver'
    and membership.status = 'active'
  for update of driver;
  if current_driver.id is null then raise exception 'active_driver_membership_required'; end if;

  if not exists (
    select 1 from public.driver_shifts shift
    where shift.event_id = target_event_id
      and shift.driver_id = current_driver.id
      and shift.status = 'active'
  ) then raise exception 'active_shift_required'; end if;

  if target_transfer_id is not null and not exists (
    select 1 from public.transfers transfer
    where transfer.id = target_transfer_id
      and transfer.event_id = target_event_id
      and transfer.assigned_driver_id = current_driver.id
  ) then raise exception 'assigned_transfer_required'; end if;

  insert into public.incidents (event_id, transfer_id, driver_id, type, description, status)
  values (target_event_id, target_transfer_id, current_driver.id, target_type, trim(target_description), 'open')
  returning * into current_incident;

  update public.drivers
  set active_incident_id = current_incident.id, status = 'incident'
  where id = current_driver.id and event_id = target_event_id;

  if target_transfer_id is not null then
    insert into public.transfer_events (transfer_id, event_type, actor_user_id, metadata)
    values (
      target_transfer_id,
      'coordinator_intervention',
      auth.uid(),
      jsonb_build_object('incident_id', current_incident.id, 'source', 'mobile_driver', 'type', target_type)
    );
  end if;

  insert into public.mobile_driver_command_receipts (
    user_id, event_id, command_type, idempotency_key, entity_id, response
  ) values (
    auth.uid(), target_event_id, 'incident_create', target_idempotency_key,
    current_incident.id,
    jsonb_build_object(
      'status', current_incident.status,
      'transfer_id', target_transfer_id,
      'type', target_type,
      'description', trim(target_description)
    )
  );

  return current_incident;
end;
$$;

create or replace function public.driver_allowed_transfer_actions(
  target_event_id uuid,
  target_transfer_id uuid
)
returns text[]
language sql
stable
security definer
set search_path = ''
as $$
  select case transfer.status
    when 'assigned' then array['confirm', 'start_route_to_pickup']::text[]
    when 'confirmed' then array['start_route_to_pickup']::text[]
    when 'driver_en_route' then array['mark_arrived']::text[]
    when 'driver_arrived' then array['passenger_on_board']::text[]
    when 'passenger_on_board' then array['complete']::text[]
    when 'in_progress' then array['complete']::text[]
    else array[]::text[]
  end
  from public.transfers transfer
  join public.drivers driver on driver.id = transfer.assigned_driver_id
  where transfer.id = target_transfer_id
    and transfer.event_id = target_event_id
    and driver.event_id = target_event_id
    and driver.user_id = auth.uid()
    and exists (
      select 1 from public.event_memberships membership
      where membership.event_id = target_event_id
        and membership.user_id = auth.uid()
        and membership.role = 'driver'
        and membership.status = 'active'
    )
    and exists (
      select 1 from public.driver_shifts shift
      where shift.event_id = target_event_id
        and shift.driver_id = driver.id
        and shift.status = 'active'
    );
$$;

create or replace function public.claim_mobile_notification_outbox(
  target_limit integer default 50
)
returns setof public.notification_outbox
language sql
security definer
set search_path = ''
as $$
  with candidates as (
    select item.id
    from public.notification_outbox item
    where item.status in ('pending', 'failed')
      and item.available_at <= now()
      and item.attempt_count < 5
    order by item.created_at
    for update skip locked
    limit least(greatest(target_limit, 1), 100)
  )
  update public.notification_outbox item
  set status = 'processing',
      attempt_count = item.attempt_count + 1,
      last_error_code = null
  from candidates
  where item.id = candidates.id
  returning item.*;
$$;

create or replace function public.enqueue_driver_transfer_notification()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_user uuid;
  notification_kind text;
begin
  if new.assigned_driver_id is null then return new; end if;
  select user_id into target_user from public.drivers where id = new.assigned_driver_id;
  if target_user is null then return new; end if;

  if tg_op = 'INSERT' then
    notification_kind := 'transfer_assigned';
  elsif old.assigned_driver_id is distinct from new.assigned_driver_id then
    notification_kind := 'transfer_assigned';
  elsif old.status is distinct from new.status and new.status = 'cancelled' then
    notification_kind := 'transfer_cancelled';
  elsif old.notes is distinct from new.notes then
    notification_kind := 'transfer_notes_updated';
  elsif old.assigned_vehicle_id is distinct from new.assigned_vehicle_id then
    notification_kind := 'vehicle_changed';
  elsif old.requested_pickup_at is distinct from new.requested_pickup_at then
    notification_kind := 'pickup_time_changed';
  elsif old.status is distinct from new.status then
    notification_kind := 'transfer_updated';
  else
    return new;
  end if;

  insert into public.notification_outbox (
    event_id, target_user_id, notification_type, entity_type, entity_id,
    dedupe_key, title_key, body_key, data
  ) values (
    new.event_id,
    target_user,
    notification_kind,
    'transfer',
    new.id,
    'transfer:' || new.id::text || ':' || notification_kind || ':' || extract(epoch from new.updated_at)::text,
    'mobile.push.' || notification_kind || '.title',
    'mobile.push.' || notification_kind || '.body',
    jsonb_build_object(
      'route', '/(driver)/transfers/' || new.id::text,
      'transferId', new.id,
      'eventId', new.event_id
    )
  ) on conflict (dedupe_key) do nothing;
  return new;
end;
$$;

drop trigger if exists transfers_enqueue_driver_notification on public.transfers;
create trigger transfers_enqueue_driver_notification
after insert or update of assigned_driver_id, assigned_vehicle_id, requested_pickup_at, notes, status
on public.transfers
for each row execute function public.enqueue_driver_transfer_notification();

revoke all on function public.enqueue_driver_transfer_notification()
from public, anon, authenticated;
revoke all on function public.claim_mobile_notification_outbox(integer)
from public, anon, authenticated;
revoke all on function public.register_mobile_device_installation(
  uuid, text, text, text, text
) from public, anon;
revoke all on function public.disable_mobile_device_installation(uuid)
from public, anon;
grant execute on function public.register_mobile_device_installation(
  uuid, text, text, text, text
) to authenticated;
grant execute on function public.disable_mobile_device_installation(uuid)
to authenticated;
grant execute on function public.claim_mobile_notification_outbox(integer)
to service_role;

revoke all on function public.update_current_driver_location(
  uuid, uuid, bigint, double precision, double precision, double precision,
  double precision, double precision, timestamptz, text
) from public, anon;
revoke all on function public.mobile_driver_transition_transfer(
  uuid, uuid, public.transfer_status, public.transfer_status, uuid
) from public, anon;
revoke all on function public.mobile_driver_create_incident(
  uuid, uuid, text, text, uuid
) from public, anon;
revoke all on function public.driver_allowed_transfer_actions(uuid, uuid)
from public, anon;

grant execute on function public.update_current_driver_location(
  uuid, uuid, bigint, double precision, double precision, double precision,
  double precision, double precision, timestamptz, text
) to authenticated;
grant execute on function public.mobile_driver_transition_transfer(
  uuid, uuid, public.transfer_status, public.transfer_status, uuid
) to authenticated;
grant execute on function public.mobile_driver_create_incident(
  uuid, uuid, text, text, uuid
) to authenticated;
grant execute on function public.driver_allowed_transfer_actions(uuid, uuid)
to authenticated;

do $$
begin
  alter publication supabase_realtime add table public.driver_shifts;
exception when duplicate_object then null; when undefined_object then null;
end;
$$;
