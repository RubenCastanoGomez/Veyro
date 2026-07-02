drop policy if exists "Event coordinators can create invitations"
on public.event_invitations;

create policy "Event coordinators can create driver invitations"
on public.event_invitations for insert
to authenticated
with check (
  public.has_event_role(event_id, 'coordinator')
  and invited_by = auth.uid()
  and role = 'driver'
);

revoke select(token_hash) on public.event_invitations from anon, authenticated;
revoke select(token_hash) on public.event_access_links from anon, authenticated;
