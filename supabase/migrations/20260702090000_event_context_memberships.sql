alter table public.event_memberships
  add column if not exists status text not null default 'active'
  check (status in ('invited', 'active', 'disabled', 'revoked'));

alter table public.event_memberships
  add column if not exists joined_at timestamptz;

alter table public.event_memberships
  add column if not exists updated_at timestamptz not null default now();

update public.event_memberships
set joined_at = coalesce(joined_at, created_at)
where joined_at is null;

create index if not exists event_memberships_user_status_idx
on public.event_memberships(user_id, status);

create index if not exists event_memberships_event_role_status_idx
on public.event_memberships(event_id, role, status);

drop trigger if exists event_memberships_set_updated_at on public.event_memberships;

create trigger event_memberships_set_updated_at
before update on public.event_memberships
for each row execute function public.set_updated_at();

create or replace function public.is_event_member(target_event_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.event_memberships
    where event_id = target_event_id
      and user_id = auth.uid()
      and status = 'active'
  );
$$;

create or replace function public.has_event_role(target_event_id uuid, required_role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.event_memberships
    where event_id = target_event_id
      and user_id = auth.uid()
      and role = required_role
      and status = 'active'
  );
$$;

create policy "Event members can read event organizations"
on public.organizations for select
to authenticated
using (
  exists (
    select 1
    from public.events
    join public.event_memberships
      on event_memberships.event_id = events.id
    where events.organization_id = organizations.id
      and event_memberships.user_id = auth.uid()
      and event_memberships.status = 'active'
  )
);

drop policy if exists "Global coordinators can create events" on public.events;
drop policy if exists "Event coordinators can update events" on public.events;

create policy "Operational users cannot create events"
on public.events for insert
to authenticated
with check (false);

create policy "Operational users cannot update events"
on public.events for update
to authenticated
using (false)
with check (false);
