-- Development database regression. All fixtures and side effects are rolled back.
begin;
do $$
<<client_note_atomic>>
declare
  fixture record;
  transfer_id uuid := gen_random_uuid();
  command_key uuid := gen_random_uuid();
  initial_version timestamptz := now() - interval '1 day';
  first_result jsonb;
  replay_result jsonb;
  event_count integer;
begin
  select t.event_id, t.client_id, t.origin_location_id, t.destination_location_id into fixture
  from public.transfers t
  join public.event_memberships m on m.event_id = t.event_id and m.user_id = t.client_id
  where m.role = 'client' and m.status = 'active'
  limit 1;
  if not found then raise exception 'Development fixture unavailable'; end if;
  insert into public.transfers
    (id, event_id, client_id, passenger_reference, origin_location_id, destination_location_id,
     requested_pickup_at, passenger_count, status, updated_at)
  values (transfer_id, fixture.event_id, fixture.client_id, 'QA atomic note rollback',
    fixture.origin_location_id, fixture.destination_location_id, now(), 1, 'requested', initial_version);

  first_result := public.mobile_client_update_transfer_notes(fixture.client_id, fixture.event_id,
    transfer_id, initial_version, 'QA note', command_key);
  replay_result := public.mobile_client_update_transfer_notes(fixture.client_id, fixture.event_id,
    transfer_id, initial_version, 'QA note', command_key);
  if first_result is distinct from replay_result then raise exception 'Replay changed result'; end if;

  begin
    perform public.mobile_client_update_transfer_notes(fixture.client_id, fixture.event_id,
      transfer_id, initial_version, 'Changed payload', command_key);
    raise exception 'Different payload accepted';
  exception when sqlstate 'PT409' then null; end;
  begin
    perform public.mobile_client_update_transfer_notes(fixture.client_id, fixture.event_id,
      transfer_id, initial_version, 'QA note', gen_random_uuid());
    raise exception 'Stale new command accepted';
  exception when sqlstate 'PT409' then null; end;
  begin
    perform public.mobile_client_update_transfer_notes(gen_random_uuid(), fixture.event_id,
      transfer_id, initial_version, 'QA note', gen_random_uuid());
    raise exception 'Wrong actor accepted';
  exception when sqlstate 'PT403' then null; end;
  begin
    perform public.mobile_client_update_transfer_notes(fixture.client_id, gen_random_uuid(),
      transfer_id, initial_version, 'QA note', gen_random_uuid());
    raise exception 'Wrong event accepted';
  exception when sqlstate 'PT403' then null; end;
  begin
    perform public.mobile_client_update_transfer_notes(fixture.client_id, fixture.event_id,
      transfer_id, initial_version, repeat('x', 2001), gen_random_uuid());
    raise exception 'Oversized note accepted';
  exception when sqlstate 'PT400' then null; end;

  -- Simulate later lifecycle progress: acknowledgement is not a fresh edit.
  update public.transfers set status = 'cancelled' where id = transfer_id;
  replay_result := public.mobile_client_update_transfer_notes(fixture.client_id, fixture.event_id,
    transfer_id, initial_version, 'QA note', command_key);
  if first_result is distinct from replay_result then raise exception 'Late replay rejected'; end if;
  begin
    perform public.mobile_client_update_transfer_notes(fixture.client_id, fixture.event_id,
      transfer_id, (first_result->>'updatedAt')::timestamptz, 'New edit', gen_random_uuid());
    raise exception 'Cancelled transfer edited';
  exception when sqlstate 'PT403' then null; end;

  select count(*) into event_count from public.transfer_events te
  where te.transfer_id = client_note_atomic.transfer_id and te.event_type = 'transfer_note_updated';
  if event_count <> 1 then raise exception 'Duplicate audit event'; end if;
end;
$$ language plpgsql;
rollback;
