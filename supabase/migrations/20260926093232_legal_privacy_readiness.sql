-- Veyro legal/privacy readiness. Public legal identity remains externally configured.

create table public.legal_acceptances (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  document_type text not null check (
    document_type in (
      'terms',
      'privacy',
      'driver_location_notice'
    )
  ),
  document_version text not null check (
    document_version ~ '^20[0-9]{2}-[0-9]{2}-[0-9]{2}$'
  ),
  action text not null check (action in ('accepted', 'acknowledged')),
  source text not null check (source in ('web', 'mobile')),
  event_id uuid references public.events(id) on delete set null,
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint legal_acceptances_semantics_check check (
    (document_type = 'terms' and action = 'accepted')
    or (document_type in ('privacy', 'driver_location_notice') and action = 'acknowledged')
  )
);

create unique index legal_acceptances_evidence_unique_idx
on public.legal_acceptances (
  user_id,
  document_type,
  document_version,
  action,
  coalesce(event_id, '00000000-0000-0000-0000-000000000000'::uuid)
);

create index legal_acceptances_user_document_idx
on public.legal_acceptances(user_id, document_type, occurred_at desc);

alter table public.legal_acceptances enable row level security;

revoke all on table public.legal_acceptances from public, anon, authenticated;
grant select on table public.legal_acceptances to authenticated;
grant all on table public.legal_acceptances to service_role;

create policy "Users can read their own legal evidence"
on public.legal_acceptances for select
to authenticated
using (user_id = auth.uid());

-- No insert/update/delete policy is intentional. Evidence is append-only and
-- can only be created for auth.uid() through the constrained function below.
create or replace function public.acknowledge_legal_document(
  target_document_type text,
  target_document_version text,
  target_source text,
  target_event_id uuid default null
)
returns public.legal_acceptances
language plpgsql
security definer
set search_path = ''
as $$
declare
  acceptance public.legal_acceptances%rowtype;
begin
  if auth.uid() is null then
    raise exception 'authentication_required';
  end if;

  if target_document_type not in ('privacy', 'driver_location_notice') then
    raise exception 'document_not_acknowledgeable';
  end if;

  if target_document_version !~ '^20[0-9]{2}-[0-9]{2}-[0-9]{2}$' then
    raise exception 'invalid_document_version';
  end if;

  if target_source not in ('web', 'mobile') then
    raise exception 'invalid_acceptance_source';
  end if;

  if target_document_type = 'driver_location_notice'
    and target_document_version <> '2026-09-26' then
    raise exception 'unsupported_document_version';
  end if;

  if target_document_type = 'driver_location_notice'
    and target_source <> 'mobile' then
    raise exception 'invalid_acceptance_source';
  end if;

  if target_document_type = 'privacy'
    and target_document_version <> '2026-09-26' then
    raise exception 'unsupported_document_version';
  end if;

  if target_event_id is not null and not exists (
    select 1
    from public.event_memberships membership
    where membership.event_id = target_event_id
      and membership.user_id = auth.uid()
      and membership.status = 'active'
      and (
        target_document_type <> 'driver_location_notice'
        or membership.role = 'driver'
      )
  ) then
    raise exception 'active_event_membership_required';
  end if;

  insert into public.legal_acceptances (
    user_id,
    document_type,
    document_version,
    action,
    source,
    event_id
  ) values (
    auth.uid(),
    target_document_type,
    target_document_version,
    'acknowledged',
    target_source,
    null
  )
  on conflict do nothing
  returning * into acceptance;

  if acceptance.id is null then
    select evidence.* into acceptance
    from public.legal_acceptances evidence
    where evidence.user_id = auth.uid()
      and evidence.document_type = target_document_type
      and evidence.document_version = target_document_version
      and evidence.action = 'acknowledged'
      and evidence.event_id is null;
  end if;

  return acceptance;
end;
$$;

revoke all on function public.acknowledge_legal_document(text, text, text, uuid)
from public, anon;
grant execute on function public.acknowledge_legal_document(text, text, text, uuid)
to authenticated;

-- Registration evidence originates from the server-controlled sign-up flow.
create or replace function public.record_registration_legal_evidence()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.raw_user_meta_data ->> 'terms_version' is not null
    and new.raw_user_meta_data ->> 'terms_accepted_at' is not null
    and new.raw_user_meta_data ->> 'terms_version' = '2026-09-26' then
    insert into public.legal_acceptances (
      user_id,
      document_type,
      document_version,
      action,
      source,
      occurred_at
    ) values (
      new.id,
      'terms',
      new.raw_user_meta_data ->> 'terms_version',
      'accepted',
      'web',
      (new.raw_user_meta_data ->> 'terms_accepted_at')::timestamptz
    ) on conflict do nothing;
  end if;

  if new.raw_user_meta_data ->> 'privacy_version' is not null
    and new.raw_user_meta_data ->> 'privacy_acknowledged_at' is not null
    and new.raw_user_meta_data ->> 'privacy_version' = '2026-09-26' then
    insert into public.legal_acceptances (
      user_id,
      document_type,
      document_version,
      action,
      source,
      occurred_at
    ) values (
      new.id,
      'privacy',
      new.raw_user_meta_data ->> 'privacy_version',
      'acknowledged',
      'web',
      (new.raw_user_meta_data ->> 'privacy_acknowledged_at')::timestamptz
    ) on conflict do nothing;
  end if;

  return new;
end;
$$;

revoke all on function public.record_registration_legal_evidence()
from public, anon, authenticated;

drop trigger if exists auth_user_legal_evidence on auth.users;
create trigger auth_user_legal_evidence
after insert on auth.users
for each row execute function public.record_registration_legal_evidence();

-- Client access links are intended for event groups, so they remain multi-use
-- while receiving finite secure defaults. Existing active unbounded links are
-- bounded from migration time without changing invitation behavior.
alter table public.event_access_links
  alter column expires_at set default (now() + interval '7 days'),
  alter column max_uses set default 250;

update public.event_access_links
set
  expires_at = coalesce(expires_at, now() + interval '7 days'),
  max_uses = coalesce(max_uses, 250)
where status = 'active'
  and (expires_at is null or max_uses is null);

-- Replace the shift close command so live precise location cleanup happens in
-- the same transaction. Shift endpoint coordinates remain historical evidence.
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

  select * into current_shift
  from public.driver_shifts shift
  where shift.event_id = target_event_id
    and shift.driver_id = current_driver.id
    and shift.status = 'active'
  for update;

  if current_shift.id is null then
    select * into current_shift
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
    select 1 from public.transfers transfer
    where transfer.event_id = target_event_id
      and transfer.assigned_driver_id = current_driver.id
      and transfer.status in (
        'assigned', 'confirmed', 'driver_en_route', 'driver_arrived',
        'passenger_on_board', 'in_progress'
      )
  ) then
    raise exception 'active_transfer_exists';
  end if;

  select * into current_location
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

  delete from public.driver_locations
  where event_id = target_event_id
    and driver_id = current_driver.id;

  update public.drivers
  set
    shift_ends_at = ended_timestamp,
    standby_location_id = null,
    standby_mode = 'general_availability',
    status = 'off_shift',
    last_known_latitude = null,
    last_known_longitude = null,
    last_location_updated_at = null
  where id = current_driver.id
    and event_id = target_event_id;

  return current_shift;
end;
$$;

revoke all on function public.end_driver_shift(uuid) from public, anon;
grant execute on function public.end_driver_shift(uuid) to authenticated;

-- Retention is deliberately manual until a production scheduler and final
-- contractual policy are configured. target_execute=false is a safe dry run.
create or replace function public.cleanup_expired_operational_data(
  target_execute boolean default false,
  target_now timestamptz default now(),
  target_transfer_retention interval default interval '24 months',
  target_shift_retention interval default interval '24 months',
  target_incident_retention interval default interval '24 months',
  target_invitation_retention interval default interval '90 days',
  target_notification_retention interval default interval '90 days',
  target_command_retention interval default interval '30 days',
  target_auth_audit_retention interval default interval '12 months',
  target_installation_retention interval default interval '90 days'
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  result jsonb;
begin
  select jsonb_build_object(
    'dryRun', not target_execute,
    'transfers', (select count(*) from public.transfers where status in ('completed', 'cancelled', 'rejected', 'no_show') and updated_at < target_now - target_transfer_retention),
    'shifts', (select count(*) from public.driver_shifts where status in ('completed', 'cancelled') and ended_at < target_now - target_shift_retention),
    'incidents', (select count(*) from public.incidents where status in ('resolved', 'dismissed') and coalesce(resolved_at, created_at) < target_now - target_incident_retention),
    'invitations', (select count(*) from public.event_invitations where status <> 'pending' and updated_at < target_now - target_invitation_retention),
    'accessLinks', (select count(*) from public.event_access_links where (status in ('expired', 'revoked') or expires_at < target_now) and updated_at < target_now - target_invitation_retention),
    'notificationOutbox', (select count(*) from public.notification_outbox where status in ('sent', 'failed') and coalesce(processed_at, updated_at) < target_now - target_notification_retention),
    'commandReceipts', (select count(*) from public.mobile_driver_command_receipts where created_at < target_now - target_command_retention),
    'authAuditLogs', (select count(*) from public.auth_audit_logs where created_at < target_now - target_auth_audit_retention),
    'deviceInstallations', (select count(*) from public.device_installations where enabled = false and last_seen_at < target_now - target_installation_retention)
  ) into result;

  if not target_execute then
    return result;
  end if;

  delete from public.incidents
  where status in ('resolved', 'dismissed')
    and coalesce(resolved_at, created_at) < target_now - target_incident_retention;
  delete from public.transfers
  where status in ('completed', 'cancelled', 'rejected', 'no_show')
    and updated_at < target_now - target_transfer_retention;
  delete from public.driver_shifts
  where status in ('completed', 'cancelled')
    and ended_at < target_now - target_shift_retention;
  delete from public.event_invitations
  where status <> 'pending'
    and updated_at < target_now - target_invitation_retention;
  delete from public.event_access_links
  where (status in ('expired', 'revoked') or expires_at < target_now)
    and updated_at < target_now - target_invitation_retention;
  delete from public.notification_outbox
  where status in ('sent', 'failed')
    and coalesce(processed_at, updated_at) < target_now - target_notification_retention;
  delete from public.mobile_driver_command_receipts
  where created_at < target_now - target_command_retention;
  delete from public.auth_audit_logs
  where created_at < target_now - target_auth_audit_retention;
  delete from public.device_installations
  where enabled = false
    and last_seen_at < target_now - target_installation_retention;

  return result || jsonb_build_object('executed', true);
end;
$$;

revoke all on function public.cleanup_expired_operational_data(
  boolean, timestamptz, interval, interval, interval, interval, interval,
  interval, interval, interval
) from public, anon, authenticated;
grant execute on function public.cleanup_expired_operational_data(
  boolean, timestamptz, interval, interval, interval, interval, interval,
  interval, interval, interval
) to service_role;
