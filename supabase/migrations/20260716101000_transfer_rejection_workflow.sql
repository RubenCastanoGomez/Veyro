-- Persist coordinator rejection decisions and client delivery state.

alter table public.transfers
  add column if not exists rejection_reason text,
  add column if not exists rejection_note text,
  add column if not exists rejected_at timestamptz,
  add column if not exists rejected_by uuid references auth.users(id) on delete set null,
  add column if not exists client_notification_status text,
  add column if not exists client_notified_at timestamptz,
  add column if not exists client_notification_error text;

alter table public.transfers
  drop constraint if exists transfers_rejection_reason_check,
  drop constraint if exists transfers_rejection_note_check,
  drop constraint if exists transfers_client_notification_status_check,
  drop constraint if exists transfers_rejected_metadata_check;

alter table public.transfers
  add constraint transfers_rejection_reason_check check (
    rejection_reason is null
    or rejection_reason in (
      'no_available_driver',
      'no_vehicle_capacity',
      'cannot_reach_pickup_in_time',
      'invalid_route_details',
      'operational_conflict',
      'other'
    )
  ),
  add constraint transfers_rejection_note_check check (
    rejection_note is null or char_length(rejection_note) <= 1000
  ),
  add constraint transfers_client_notification_status_check check (
    client_notification_status is null
    or client_notification_status in ('pending', 'sent', 'failed', 'not_configured')
  ),
  add constraint transfers_rejected_metadata_check check (
    status <> 'rejected'
    or (
      rejection_reason is not null
      and rejection_note is not null
      and rejected_at is not null
      and client_notification_status is not null
    )
  );

create index if not exists transfers_rejected_at_idx
on public.transfers(event_id, rejected_at desc)
where status = 'rejected';

create or replace function public.reject_attention_transfer(
  target_transfer_id uuid,
  target_event_id uuid,
  target_rejection_reason text,
  target_rejection_note text
)
returns public.transfers
language plpgsql
security invoker
set search_path = public
as $$
declare
  current_transfer public.transfers%rowtype;
  rejected_transfer public.transfers%rowtype;
  normalized_note text;
begin
  if auth.uid() is null then
    raise exception 'authentication_required';
  end if;

  if not public.has_event_role(target_event_id, 'coordinator') then
    raise exception 'coordinator_permission_required';
  end if;

  if target_rejection_reason not in (
    'no_available_driver',
    'no_vehicle_capacity',
    'cannot_reach_pickup_in_time',
    'invalid_route_details',
    'operational_conflict',
    'other'
  ) then
    raise exception 'invalid_rejection_reason';
  end if;

  normalized_note := nullif(btrim(target_rejection_note), '');

  if normalized_note is null or char_length(normalized_note) < 3 then
    raise exception 'rejection_note_required';
  end if;

  if char_length(normalized_note) > 1000 then
    raise exception 'rejection_note_too_long';
  end if;

  select *
  into current_transfer
  from public.transfers
  where id = target_transfer_id
    and event_id = target_event_id
  for update;

  if not found then
    raise exception 'transfer_not_found';
  end if;

  if current_transfer.status <> 'needs_attention' then
    raise exception 'transfer_not_rejectable';
  end if;

  update public.transfers
  set
    status = 'rejected',
    assigned_driver_id = null,
    assigned_vehicle_id = null,
    assignment_type = null,
    rejection_reason = target_rejection_reason,
    rejection_note = normalized_note,
    rejected_at = now(),
    rejected_by = auth.uid(),
    client_notification_status = 'pending',
    client_notified_at = null,
    client_notification_error = null
  where id = current_transfer.id
  returning * into rejected_transfer;

  insert into public.transfer_events (
    transfer_id,
    event_type,
    actor_user_id,
    metadata
  ) values (
    rejected_transfer.id,
    'transfer_rejected',
    auth.uid(),
    jsonb_build_object('reason', target_rejection_reason)
  );

  return rejected_transfer;
end;
$$;

revoke all on function public.reject_attention_transfer(uuid, uuid, text, text)
from public, anon;

grant execute on function public.reject_attention_transfer(uuid, uuid, text, text)
to authenticated;

-- A client may cancel an eligible own transfer, but cannot choose another
-- terminal state or modify another user's transfer through the update policy.
drop policy if exists "Clients can cancel eligible transfers" on public.transfers;

create policy "Clients can cancel eligible transfers"
on public.transfers for update
to authenticated
using (
  client_id = auth.uid()
  and status in ('requested', 'assigning', 'assigned', 'confirmed')
)
with check (
  client_id = auth.uid()
  and status = 'cancelled'
);
