-- BFF-only command: the actor is taken from its verified JWT, never request JSON.
-- Note, audit event, notification triggers and receipt commit together.
create or replace function public.mobile_client_update_transfer_notes(
  target_user_id uuid,
  target_event_id uuid,
  target_transfer_id uuid,
  expected_updated_at timestamptz,
  target_notes text,
  target_idempotency_key uuid
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  current_transfer record;
  receipt record;
  fingerprint text;
  result jsonb;
  updated_time timestamptz;
begin
  if target_user_id is null or target_event_id is null or target_transfer_id is null
    or expected_updated_at is null or target_idempotency_key is null
    or length(target_notes) > 2000 then
    raise exception using errcode = 'PT400', message = 'validation_failed';
  end if;

  perform 1 from public.event_memberships
  where user_id = target_user_id and event_id = target_event_id
    and role = 'client' and status = 'active'
  for share;
  if not found then
    raise exception using errcode = 'PT403', message = 'forbidden';
  end if;

  -- Serialize retries of one actor/key, including attempts against another entity.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(target_user_id::text || ':' || target_idempotency_key::text, 0)
  );
  select id, status, updated_at into current_transfer
  from public.transfers
  where id = target_transfer_id and event_id = target_event_id and client_id = target_user_id
  for update;
  if not found then
    raise exception using errcode = 'PT404', message = 'not_found';
  end if;

  fingerprint := pg_catalog.md5(pg_catalog.jsonb_build_object(
    'transferId', target_transfer_id,
    'expectedUpdatedAt', expected_updated_at,
    'notes', target_notes
  )::text);
  select command_type, entity_id, event_id, response into receipt
  from public.mobile_driver_command_receipts
  where user_id = target_user_id and idempotency_key = target_idempotency_key;
  if found then
    if receipt.command_type <> 'client_update_transfer_notes'
      or receipt.entity_id is distinct from target_transfer_id
      or receipt.event_id <> target_event_id
      or receipt.response->>'requestFingerprint' is distinct from fingerprint then
      raise exception using errcode = 'PT409', message = 'conflict';
    end if;
    return pg_catalog.jsonb_build_object('updatedAt', receipt.response->>'updatedAt');
  end if;

  if current_transfer.status not in ('requested', 'assigning', 'assigned', 'confirmed', 'needs_attention') then
    raise exception using errcode = 'PT403', message = 'forbidden';
  end if;
  if current_transfer.updated_at <> expected_updated_at then
    raise exception using errcode = 'PT409', message = 'conflict';
  end if;

  update public.transfers set notes = target_notes
  where id = target_transfer_id
  returning updated_at into updated_time;

  insert into public.transfer_events (actor_user_id, event_type, metadata, transfer_id)
  values (target_user_id, 'transfer_note_updated',
    pg_catalog.jsonb_build_object('actor_role', 'client', 'has_note', target_notes is not null, 'source', 'mobile'),
    target_transfer_id);

  result := pg_catalog.jsonb_build_object('updatedAt', updated_time);
  insert into public.mobile_driver_command_receipts
    (user_id, event_id, command_type, idempotency_key, entity_id, response)
  values (target_user_id, target_event_id, 'client_update_transfer_notes', target_idempotency_key,
    target_transfer_id, result || pg_catalog.jsonb_build_object('requestFingerprint', fingerprint));
  return result;
end;
$$;

revoke all on function public.mobile_client_update_transfer_notes(uuid, uuid, uuid, timestamptz, text, uuid)
from public, anon, authenticated;
grant execute on function public.mobile_client_update_transfer_notes(uuid, uuid, uuid, timestamptz, text, uuid)
to service_role;
