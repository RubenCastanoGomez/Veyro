-- SEC-001: close direct privilege escalation and mass-assignment paths while
-- preserving the existing server-controlled operational workflows.

-- User-controlled auth metadata is display data, never an authorization source.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, role, full_name)
  values (
    new.id,
    'client'::public.app_role,
    nullif(new.raw_user_meta_data ->> 'full_name', '')
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

-- Trigger functions and internal helpers must not be exposed as Data API RPCs.
alter function public.set_updated_at() set search_path = '';
alter function public.ensure_transfer_locations_match_event() set search_path = '';
alter function public.keep_newest_driver_location() set search_path = '';
alter function public.handle_new_event() set search_path = '';
alter function public.sync_driver_latest_location() set search_path = '';
alter function public.has_global_role(public.app_role) set search_path = '';
alter function public.is_org_coordinator(uuid) set search_path = '';
alter function public.is_event_member(uuid) set search_path = '';
alter function public.has_event_role(uuid, public.app_role) set search_path = '';
alter function public.is_driver_for_event(uuid, uuid) set search_path = '';
alter function public.driver_update_transfer_status(uuid, public.transfer_status)
  set search_path = '';
alter function public.start_driver_shift(uuid) set search_path = '';
alter function public.end_driver_shift(uuid) set search_path = '';
alter function public.reject_attention_transfer(uuid, uuid, text, text)
  set search_path = '';
alter function public.claim_automatic_transfer_assignment(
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
) set search_path = '';

revoke all on function public.set_updated_at()
from public, anon, authenticated;
revoke all on function public.ensure_transfer_locations_match_event()
from public, anon, authenticated;
revoke all on function public.keep_newest_driver_location()
from public, anon, authenticated;
revoke all on function public.handle_new_user()
from public, anon, authenticated;
revoke all on function public.handle_new_event()
from public, anon, authenticated;
revoke all on function public.sync_driver_latest_location()
from public, anon, authenticated;
revoke all on function public.has_global_role(public.app_role)
from public, anon, authenticated;
revoke all on function public.is_org_coordinator(uuid)
from public, anon, authenticated;
revoke all on function public.is_event_member(uuid)
from public, anon, authenticated;
revoke all on function public.has_event_role(uuid, public.app_role)
from public, anon, authenticated;
revoke all on function public.is_driver_for_event(uuid, uuid)
from public, anon, authenticated;

-- This platform helper is installed outside the repository migrations. It is an
-- event-trigger implementation detail and must never be a public RPC.
do $$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    execute 'revoke all on function public.rls_auto_enable() from public, anon, authenticated';
  end if;
end;
$$;

grant execute on function public.is_event_member(uuid) to authenticated;
grant execute on function public.has_event_role(uuid, public.app_role)
to authenticated;
grant execute on function public.is_driver_for_event(uuid, uuid)
to authenticated;

-- Profiles may be read by their owner or by a coordinator sharing an active
-- event. Profile role and organization ownership cannot be changed directly.
create or replace function public.can_read_event_profile(target_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    auth.uid() is not null
    and (
      target_user_id = auth.uid()
      or exists (
        select 1
        from public.event_memberships target_membership
        join public.event_memberships actor_membership
          on actor_membership.event_id = target_membership.event_id
        where target_membership.user_id = target_user_id
          and target_membership.status = 'active'
          and actor_membership.user_id = auth.uid()
          and actor_membership.role = 'coordinator'
          and actor_membership.status = 'active'
      )
    );
$$;

revoke all on function public.can_read_event_profile(uuid)
from public, anon;
grant execute on function public.can_read_event_profile(uuid)
to authenticated;

drop policy if exists "Coordinators can read organization profiles"
on public.profiles;
drop policy if exists "Users can update their own profile"
on public.profiles;

create policy "Event coordinators can read event member profiles"
on public.profiles for select
to authenticated
using (public.can_read_event_profile(id));

-- Organization and membership administration is server-controlled in the MVP.
drop policy if exists "Global coordinators can create organizations"
on public.organizations;
drop policy if exists "Organization coordinators can update organizations"
on public.organizations;
drop policy if exists "Event coordinators can manage memberships"
on public.event_memberships;

-- Invitations and access links contain security-sensitive state. Coordinators
-- read them through RLS, while all writes go through validated Server Actions.
drop policy if exists "Event coordinators can create invitations"
on public.event_invitations;
drop policy if exists "Event coordinators can create driver invitations"
on public.event_invitations;
drop policy if exists "Event coordinators can update invitations"
on public.event_invitations;
drop policy if exists "Event coordinators can create client access links"
on public.event_access_links;
drop policy if exists "Event coordinators can update client access links"
on public.event_access_links;

-- Consume a client link and activate membership under one row lock. This closes
-- the race where concurrent requests could exceed max_uses.
create or replace function public.consume_client_access_link(
  target_access_link_id uuid,
  target_user_id uuid
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_link public.event_access_links%rowtype;
  current_membership public.event_memberships%rowtype;
  joined_timestamp timestamptz;
begin
  if target_user_id is null then
    return 'invalid';
  end if;

  select *
  into current_link
  from public.event_access_links link
  where link.id = target_access_link_id
  for update;

  if current_link.id is null then
    return 'invalid';
  end if;

  if current_link.status = 'revoked' then
    return 'revoked';
  end if;

  if current_link.status = 'expired'
    or (
      current_link.expires_at is not null
      and current_link.expires_at <= now()
    )
    or (
      current_link.max_uses is not null
      and current_link.use_count >= current_link.max_uses
    )
  then
    update public.event_access_links
    set status = 'expired'
    where id = current_link.id
      and status = 'active';

    return 'expired';
  end if;

  select *
  into current_membership
  from public.event_memberships membership
  where membership.event_id = current_link.event_id
    and membership.user_id = target_user_id
    and membership.role = 'client'
  for update;

  if current_membership.status in ('disabled', 'revoked') then
    return 'membership_blocked';
  end if;

  if current_membership.status = 'active' then
    return 'already_active';
  end if;

  joined_timestamp := coalesce(current_membership.joined_at, now());

  if current_membership.id is null then
    insert into public.event_memberships (
      event_id,
      user_id,
      role,
      status,
      joined_at
    ) values (
      current_link.event_id,
      target_user_id,
      'client',
      'active',
      joined_timestamp
    );
  else
    update public.event_memberships
    set
      status = 'active',
      joined_at = joined_timestamp
    where id = current_membership.id;
  end if;

  update public.event_access_links
  set
    use_count = use_count + 1,
    status = case
      when max_uses is not null and use_count + 1 >= max_uses
        then 'expired'
      else status
    end
  where id = current_link.id;

  return 'accepted';
end;
$$;

revoke all on function public.consume_client_access_link(uuid, uuid)
from public, anon, authenticated;
grant execute on function public.consume_client_access_link(uuid, uuid)
to service_role;

-- Driver state changes are performed by constrained RPCs or validated Server
-- Actions. A driver must not be able to alter tenant IDs, assignments or status
-- fields directly through PostgREST.
drop policy if exists "Drivers can update their own operational status"
on public.drivers;

-- Current location writes require both active membership and an active shift.
create or replace function public.has_active_driver_shift(
  target_event_id uuid,
  target_driver_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    auth.uid() is not null
    and public.is_driver_for_event(target_event_id, target_driver_id)
    and exists (
      select 1
      from public.driver_shifts shift
      where shift.event_id = target_event_id
        and shift.driver_id = target_driver_id
        and shift.user_id = auth.uid()
        and shift.status = 'active'
    );
$$;

revoke all on function public.has_active_driver_shift(uuid, uuid)
from public, anon;
grant execute on function public.has_active_driver_shift(uuid, uuid)
to authenticated;

drop policy if exists "Drivers can insert their own locations"
on public.driver_locations;
drop policy if exists "Drivers can update their own locations"
on public.driver_locations;

create policy "On-shift drivers can insert their own locations"
on public.driver_locations for insert
to authenticated
with check (public.has_active_driver_shift(event_id, driver_id));

create policy "On-shift drivers can update their own locations"
on public.driver_locations for update
to authenticated
using (public.has_active_driver_shift(event_id, driver_id))
with check (public.has_active_driver_shift(event_id, driver_id));

-- A driver acting through the lifecycle RPC must also have a current shift.
create or replace function public.enforce_active_shift_for_driver_transition()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if auth.uid() is not null
    and old.assigned_driver_id is not null
    and exists (
      select 1
      from public.drivers driver
      where driver.id = old.assigned_driver_id
        and driver.event_id = old.event_id
        and driver.user_id = auth.uid()
    )
    and not public.has_active_driver_shift(old.event_id, old.assigned_driver_id)
  then
    raise exception 'active_driver_shift_required';
  end if;

  return new;
end;
$$;

revoke all on function public.enforce_active_shift_for_driver_transition()
from public, anon, authenticated;

drop trigger if exists transfers_require_driver_active_shift
on public.transfers;

create trigger transfers_require_driver_active_shift
before update of status on public.transfers
for each row
when (old.status is distinct from new.status)
execute function public.enforce_active_shift_for_driver_transition();

-- Client mutations are handled by Server Actions using explicit DTOs. Direct
-- table INSERT/UPDATE previously allowed protected fields to be supplied.
drop policy if exists "Clients can create their transfers"
on public.transfers;
drop policy if exists "Clients can cancel eligible transfers"
on public.transfers;

-- Clients may read a safe operational timeline, but cannot inject events or
-- read coordinator-only assignment diagnostics.
drop policy if exists "Involved users can create transfer events"
on public.transfer_events;
drop policy if exists "Users can read transfer events they are involved in"
on public.transfer_events;

create policy "Coordinators and assigned drivers can create transfer events"
on public.transfer_events for insert
to authenticated
with check (
  actor_user_id = auth.uid()
  and exists (
    select 1
    from public.transfers transfer
    where transfer.id = transfer_events.transfer_id
      and (
        public.has_event_role(transfer.event_id, 'coordinator')
        or (
          transfer.assigned_driver_id is not null
          and exists (
            select 1
            from public.drivers driver
            where driver.id = transfer.assigned_driver_id
              and driver.event_id = transfer.event_id
              and driver.user_id = auth.uid()
          )
        )
      )
  )
);

create policy "Involved users can read safe transfer events"
on public.transfer_events for select
to authenticated
using (
  exists (
    select 1
    from public.transfers transfer
    where transfer.id = transfer_events.transfer_id
      and (
        public.has_event_role(transfer.event_id, 'coordinator')
        or (
          transfer.assigned_driver_id is not null
          and exists (
            select 1
            from public.drivers driver
            where driver.id = transfer.assigned_driver_id
              and driver.event_id = transfer.event_id
              and driver.user_id = auth.uid()
          )
        )
        or (
          transfer.client_id = auth.uid()
          and transfer_events.event_type in (
            'transfer_created',
            'driver_assigned',
            'driver_confirmed',
            'driver_en_route',
            'driver_arrived',
            'passenger_on_board',
            'transfer_completed',
            'transfer_cancelled',
            'transfer_rejected',
            'transfer_note_updated'
          )
        )
      )
  )
);

-- Incident descriptions are operational data for coordinators and the owning
-- driver. Clients receive transfer state, not internal incident records.
drop policy if exists "Users can read involved incidents"
on public.incidents;

create policy "Coordinators and owning drivers can read incidents"
on public.incidents for select
to authenticated
using (
  public.has_event_role(event_id, 'coordinator')
  or (
    driver_id is not null
    and public.is_driver_for_event(event_id, driver_id)
  )
);

drop policy if exists "Drivers can report incidents"
on public.incidents;

create policy "Drivers can report scoped incidents"
on public.incidents for insert
to authenticated
with check (
  driver_id is not null
  and public.is_driver_for_event(event_id, driver_id)
  and (
    transfer_id is null
    or exists (
      select 1
      from public.transfers transfer
      where transfer.id = incidents.transfer_id
        and transfer.event_id = incidents.event_id
        and transfer.assigned_driver_id = incidents.driver_id
    )
  )
);

alter table public.incidents
  drop constraint if exists incidents_description_length_check,
  drop constraint if exists incidents_type_check;

alter table public.incidents
  add constraint incidents_description_length_check
    check (char_length(description) between 8 and 1000) not valid,
  add constraint incidents_type_check
    check (
      type in (
        'delay',
        'vehicle_issue',
        'route_issue',
        'passenger_issue',
        'medical',
        'other'
      )
    ) not valid;

-- Reject future-dated GPS samples that could remain falsely "recent".
create or replace function public.validate_driver_location_timestamp()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.recorded_at > now() + interval '5 minutes' then
    raise exception 'driver_location_timestamp_in_future';
  end if;

  return new;
end;
$$;

revoke all on function public.validate_driver_location_timestamp()
from public, anon, authenticated;

drop trigger if exists driver_locations_validate_timestamp
on public.driver_locations;

create trigger driver_locations_validate_timestamp
before insert or update of recorded_at on public.driver_locations
for each row execute function public.validate_driver_location_timestamp();
