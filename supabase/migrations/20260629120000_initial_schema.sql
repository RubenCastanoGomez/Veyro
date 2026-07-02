create extension if not exists pgcrypto;

create type public.app_role as enum ('client', 'driver', 'coordinator');
create type public.location_type as enum ('hotel', 'airport', 'venue', 'standby', 'restaurant', 'parking', 'other');
create type public.vehicle_status as enum ('available', 'assigned', 'in_service', 'maintenance', 'out_of_service');
create type public.driver_status as enum (
  'off_shift',
  'available',
  'standby',
  'reserved',
  'en_route_to_pickup',
  'waiting',
  'transporting',
  'break',
  'incident',
  'offline'
);
create type public.transfer_status as enum (
  'requested',
  'assigning',
  'assigned',
  'confirmed',
  'driver_en_route',
  'driver_arrived',
  'passenger_on_board',
  'in_progress',
  'completed',
  'cancelled',
  'needs_attention',
  'no_show'
);
create type public.transfer_priority as enum ('normal', 'high', 'vip', 'urgent');
create type public.assignment_type as enum ('automatic', 'chained', 'manual');
create type public.transfer_event_type as enum (
  'transfer_created',
  'assignment_started',
  'driver_assigned',
  'vehicle_assigned',
  'driver_confirmed',
  'driver_rejected',
  'assignment_expired',
  'driver_en_route',
  'driver_arrived',
  'passenger_on_board',
  'transfer_completed',
  'transfer_cancelled',
  'transfer_reassigned',
  'assignment_failed',
  'coordinator_intervention'
);
create type public.incident_status as enum ('open', 'under_review', 'resolved', 'dismissed');

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  organization_id uuid references public.organizations(id) on delete set null,
  role public.app_role not null default 'client',
  full_name text,
  phone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  slug text not null,
  starts_at timestamptz,
  ends_at timestamptz,
  timezone text not null default 'Europe/Madrid',
  status text not null default 'draft' check (status in ('draft', 'active', 'completed', 'archived')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, slug)
);

create table public.event_memberships (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  unique (event_id, user_id, role)
);

create table public.event_locations (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  name text not null,
  address text not null,
  latitude numeric(9, 6) not null,
  longitude numeric(9, 6) not null,
  type public.location_type not null default 'other',
  instructions text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.vehicles (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  plate text not null,
  make text not null,
  model text not null,
  capacity integer not null check (capacity > 0),
  category text not null default 'standard',
  status public.vehicle_status not null default 'available',
  current_driver_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (event_id, plate)
);

create table public.drivers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  status public.driver_status not null default 'off_shift',
  shift_started_at timestamptz,
  shift_ends_at timestamptz,
  assigned_vehicle_id uuid references public.vehicles(id) on delete set null,
  standby_location_id uuid references public.event_locations(id) on delete set null,
  last_known_latitude numeric(9, 6),
  last_known_longitude numeric(9, 6),
  last_location_updated_at timestamptz,
  active_incident_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (event_id, user_id)
);

alter table public.vehicles
  add constraint vehicles_current_driver_id_fkey
  foreign key (current_driver_id)
  references public.drivers(id)
  on delete set null;

create table public.driver_vehicle_assignments (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  driver_id uuid not null references public.drivers(id) on delete cascade,
  vehicle_id uuid not null references public.vehicles(id) on delete cascade,
  assigned_by uuid references auth.users(id) on delete set null,
  assigned_at timestamptz not null default now(),
  unassigned_at timestamptz
);

create table public.driver_locations (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  driver_id uuid not null references public.drivers(id) on delete cascade,
  latitude numeric(9, 6) not null,
  longitude numeric(9, 6) not null,
  accuracy_meters numeric(8, 2),
  recorded_at timestamptz not null default now()
);

create table public.transfers (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  client_id uuid not null references auth.users(id) on delete cascade,
  passenger_reference text not null,
  origin_location_id uuid not null references public.event_locations(id) on delete restrict,
  destination_location_id uuid not null references public.event_locations(id) on delete restrict,
  requested_pickup_at timestamptz not null,
  passenger_count integer not null check (passenger_count > 0),
  priority public.transfer_priority not null default 'normal',
  status public.transfer_status not null default 'requested',
  assigned_driver_id uuid references public.drivers(id) on delete set null,
  assigned_vehicle_id uuid references public.vehicles(id) on delete set null,
  estimated_pickup_at timestamptz,
  estimated_arrival_at timestamptz,
  notes text,
  assignment_type public.assignment_type,
  reassignment_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint transfers_different_locations check (origin_location_id <> destination_location_id)
);

create table public.transfer_events (
  id uuid primary key default gen_random_uuid(),
  transfer_id uuid not null references public.transfers(id) on delete cascade,
  event_type public.transfer_event_type not null,
  actor_user_id uuid references auth.users(id) on delete set null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table public.transfer_assignment_attempts (
  id uuid primary key default gen_random_uuid(),
  transfer_id uuid not null references public.transfers(id) on delete cascade,
  candidate_driver_id uuid references public.drivers(id) on delete set null,
  candidate_vehicle_id uuid references public.vehicles(id) on delete set null,
  status text not null check (status in ('proposed', 'confirmed', 'rejected', 'expired', 'failed')),
  score numeric(10, 2),
  failure_reason text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table public.incidents (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  transfer_id uuid references public.transfers(id) on delete set null,
  driver_id uuid references public.drivers(id) on delete set null,
  type text not null,
  description text not null,
  status public.incident_status not null default 'open',
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid references auth.users(id) on delete set null
);

alter table public.drivers
  add constraint drivers_active_incident_id_fkey
  foreign key (active_incident_id)
  references public.incidents(id)
  on delete set null;

create index organizations_slug_idx on public.organizations(slug);
create index profiles_organization_id_idx on public.profiles(organization_id);
create index event_memberships_user_id_idx on public.event_memberships(user_id);
create index event_memberships_event_id_role_idx on public.event_memberships(event_id, role);
create index event_locations_event_id_idx on public.event_locations(event_id);
create index vehicles_event_status_idx on public.vehicles(event_id, status);
create index drivers_event_status_idx on public.drivers(event_id, status);
create index drivers_user_id_idx on public.drivers(user_id);
create index driver_locations_driver_recorded_idx on public.driver_locations(driver_id, recorded_at desc);
create index transfers_event_status_idx on public.transfers(event_id, status);
create index transfers_client_id_idx on public.transfers(client_id);
create index transfers_assigned_driver_id_idx on public.transfers(assigned_driver_id);
create index transfers_requested_pickup_at_idx on public.transfers(requested_pickup_at);
create index transfer_events_transfer_created_idx on public.transfer_events(transfer_id, created_at desc);
create index incidents_event_status_idx on public.incidents(event_id, status);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger organizations_set_updated_at
before update on public.organizations
for each row execute function public.set_updated_at();

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

create trigger events_set_updated_at
before update on public.events
for each row execute function public.set_updated_at();

create trigger event_locations_set_updated_at
before update on public.event_locations
for each row execute function public.set_updated_at();

create trigger vehicles_set_updated_at
before update on public.vehicles
for each row execute function public.set_updated_at();

create trigger drivers_set_updated_at
before update on public.drivers
for each row execute function public.set_updated_at();

create trigger transfers_set_updated_at
before update on public.transfers
for each row execute function public.set_updated_at();

create or replace function public.ensure_transfer_locations_match_event()
returns trigger
language plpgsql
as $$
declare
  origin_event_id uuid;
  destination_event_id uuid;
begin
  select event_id into origin_event_id
  from public.event_locations
  where id = new.origin_location_id;

  select event_id into destination_event_id
  from public.event_locations
  where id = new.destination_location_id;

  if origin_event_id is null or destination_event_id is null then
    raise exception 'Transfer locations must exist.';
  end if;

  if origin_event_id <> new.event_id or destination_event_id <> new.event_id then
    raise exception 'Transfer locations must belong to the transfer event.';
  end if;

  return new;
end;
$$;

create trigger transfers_locations_match_event
before insert or update of event_id, origin_location_id, destination_location_id
on public.transfers
for each row execute function public.ensure_transfer_locations_match_event();

create or replace function public.sync_driver_latest_location()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.drivers
  set
    last_known_latitude = new.latitude,
    last_known_longitude = new.longitude,
    last_location_updated_at = new.recorded_at
  where id = new.driver_id;

  return new;
end;
$$;

create trigger driver_locations_sync_latest
after insert on public.driver_locations
for each row execute function public.sync_driver_latest_location();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  requested_role text;
begin
  requested_role := coalesce(new.raw_user_meta_data ->> 'role', 'client');

  insert into public.profiles (id, role, full_name)
  values (
    new.id,
    case
      when requested_role in ('client', 'driver', 'coordinator') then requested_role::public.app_role
      else 'client'::public.app_role
    end,
    nullif(new.raw_user_meta_data ->> 'full_name', '')
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

create or replace function public.handle_new_event()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.created_by is not null then
    insert into public.event_memberships (event_id, user_id, role)
    values (new.id, new.created_by, 'coordinator')
    on conflict do nothing;
  end if;

  return new;
end;
$$;

create trigger on_event_created
after insert on public.events
for each row execute function public.handle_new_event();

create or replace function public.has_global_role(required_role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = required_role
  );
$$;

create or replace function public.is_org_coordinator(target_organization_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and organization_id = target_organization_id
      and role = 'coordinator'
  );
$$;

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
  );
$$;

create or replace function public.is_driver_for_event(target_event_id uuid, target_driver_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.drivers
    where id = target_driver_id
      and event_id = target_event_id
      and user_id = auth.uid()
  );
$$;

alter table public.organizations enable row level security;
alter table public.profiles enable row level security;
alter table public.events enable row level security;
alter table public.event_memberships enable row level security;
alter table public.event_locations enable row level security;
alter table public.vehicles enable row level security;
alter table public.drivers enable row level security;
alter table public.driver_vehicle_assignments enable row level security;
alter table public.driver_locations enable row level security;
alter table public.transfers enable row level security;
alter table public.transfer_events enable row level security;
alter table public.transfer_assignment_attempts enable row level security;
alter table public.incidents enable row level security;

create policy "Users can read their own profile"
on public.profiles for select
to authenticated
using (id = auth.uid());

create policy "Users can update their own profile"
on public.profiles for update
to authenticated
using (id = auth.uid())
with check (id = auth.uid());

create policy "Coordinators can read organization profiles"
on public.profiles for select
to authenticated
using (organization_id is not null and public.is_org_coordinator(organization_id));

create policy "Users can read their organizations"
on public.organizations for select
to authenticated
using (
  exists (
    select 1
    from public.profiles
    where profiles.id = auth.uid()
      and profiles.organization_id = organizations.id
  )
);

create policy "Global coordinators can create organizations"
on public.organizations for insert
to authenticated
with check (public.has_global_role('coordinator'));

create policy "Organization coordinators can update organizations"
on public.organizations for update
to authenticated
using (public.is_org_coordinator(id))
with check (public.is_org_coordinator(id));

create policy "Event members can read events"
on public.events for select
to authenticated
using (public.is_event_member(id));

create policy "Global coordinators can create events"
on public.events for insert
to authenticated
with check (created_by = auth.uid() and public.has_global_role('coordinator'));

create policy "Event coordinators can update events"
on public.events for update
to authenticated
using (public.has_event_role(id, 'coordinator'))
with check (public.has_event_role(id, 'coordinator'));

create policy "Users can read their event memberships"
on public.event_memberships for select
to authenticated
using (user_id = auth.uid() or public.has_event_role(event_id, 'coordinator'));

create policy "Event coordinators can manage memberships"
on public.event_memberships for all
to authenticated
using (public.has_event_role(event_id, 'coordinator'))
with check (public.has_event_role(event_id, 'coordinator'));

create policy "Event members can read locations"
on public.event_locations for select
to authenticated
using (public.is_event_member(event_id));

create policy "Event coordinators can manage locations"
on public.event_locations for all
to authenticated
using (public.has_event_role(event_id, 'coordinator'))
with check (public.has_event_role(event_id, 'coordinator'));

create policy "Coordinators and assigned drivers can read vehicles"
on public.vehicles for select
to authenticated
using (
  public.has_event_role(event_id, 'coordinator')
  or exists (
    select 1
    from public.drivers
    where drivers.assigned_vehicle_id = vehicles.id
      and drivers.user_id = auth.uid()
  )
);

create policy "Event coordinators can manage vehicles"
on public.vehicles for all
to authenticated
using (public.has_event_role(event_id, 'coordinator'))
with check (public.has_event_role(event_id, 'coordinator'));

create policy "Coordinators and owning drivers can read drivers"
on public.drivers for select
to authenticated
using (
  public.has_event_role(event_id, 'coordinator')
  or user_id = auth.uid()
);

create policy "Event coordinators can manage drivers"
on public.drivers for all
to authenticated
using (public.has_event_role(event_id, 'coordinator'))
with check (public.has_event_role(event_id, 'coordinator'));

create policy "Drivers can update their own operational status"
on public.drivers for update
to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

create policy "Event coordinators can read vehicle assignments"
on public.driver_vehicle_assignments for select
to authenticated
using (public.has_event_role(event_id, 'coordinator') or public.is_driver_for_event(event_id, driver_id));

create policy "Event coordinators can manage vehicle assignments"
on public.driver_vehicle_assignments for all
to authenticated
using (public.has_event_role(event_id, 'coordinator'))
with check (public.has_event_role(event_id, 'coordinator'));

create policy "Coordinators can read driver locations"
on public.driver_locations for select
to authenticated
using (public.has_event_role(event_id, 'coordinator'));

create policy "Drivers can insert their own locations"
on public.driver_locations for insert
to authenticated
with check (public.is_driver_for_event(event_id, driver_id));

create policy "Clients can create their transfers"
on public.transfers for insert
to authenticated
with check (client_id = auth.uid() and public.is_event_member(event_id));

create policy "Clients can read their transfers"
on public.transfers for select
to authenticated
using (client_id = auth.uid());

create policy "Assigned drivers can read transfers"
on public.transfers for select
to authenticated
using (
  assigned_driver_id is not null
  and exists (
    select 1
    from public.drivers
    where drivers.id = transfers.assigned_driver_id
      and drivers.user_id = auth.uid()
  )
);

create policy "Event coordinators can manage transfers"
on public.transfers for all
to authenticated
using (public.has_event_role(event_id, 'coordinator'))
with check (public.has_event_role(event_id, 'coordinator'));

create policy "Clients can cancel eligible transfers"
on public.transfers for update
to authenticated
using (client_id = auth.uid() and status in ('requested', 'assigning', 'assigned', 'confirmed'))
with check (client_id = auth.uid());

create policy "Users can read transfer events they are involved in"
on public.transfer_events for select
to authenticated
using (
  exists (
    select 1
    from public.transfers
    where transfers.id = transfer_events.transfer_id
      and (
        transfers.client_id = auth.uid()
        or public.has_event_role(transfers.event_id, 'coordinator')
        or (
          transfers.assigned_driver_id is not null
          and exists (
            select 1
            from public.drivers
            where drivers.id = transfers.assigned_driver_id
              and drivers.user_id = auth.uid()
          )
        )
      )
  )
);

create policy "Involved users can create transfer events"
on public.transfer_events for insert
to authenticated
with check (
  actor_user_id = auth.uid()
  and exists (
    select 1
    from public.transfers
    where transfers.id = transfer_events.transfer_id
      and (
        transfers.client_id = auth.uid()
        or public.has_event_role(transfers.event_id, 'coordinator')
        or (
          transfers.assigned_driver_id is not null
          and exists (
            select 1
            from public.drivers
            where drivers.id = transfers.assigned_driver_id
              and drivers.user_id = auth.uid()
          )
        )
      )
  )
);

create policy "Coordinators can read assignment attempts"
on public.transfer_assignment_attempts for select
to authenticated
using (
  exists (
    select 1
    from public.transfers
    where transfers.id = transfer_assignment_attempts.transfer_id
      and public.has_event_role(transfers.event_id, 'coordinator')
  )
);

create policy "Coordinators can manage assignment attempts"
on public.transfer_assignment_attempts for all
to authenticated
using (
  exists (
    select 1
    from public.transfers
    where transfers.id = transfer_assignment_attempts.transfer_id
      and public.has_event_role(transfers.event_id, 'coordinator')
  )
)
with check (
  exists (
    select 1
    from public.transfers
    where transfers.id = transfer_assignment_attempts.transfer_id
      and public.has_event_role(transfers.event_id, 'coordinator')
  )
);

create policy "Users can read involved incidents"
on public.incidents for select
to authenticated
using (
  public.has_event_role(event_id, 'coordinator')
  or (
    driver_id is not null
    and public.is_driver_for_event(event_id, driver_id)
  )
  or (
    transfer_id is not null
    and exists (
      select 1
      from public.transfers
      where transfers.id = incidents.transfer_id
        and transfers.client_id = auth.uid()
    )
  )
);

create policy "Drivers can report incidents"
on public.incidents for insert
to authenticated
with check (
  driver_id is not null
  and public.is_driver_for_event(event_id, driver_id)
);

create policy "Event coordinators can manage incidents"
on public.incidents for all
to authenticated
using (public.has_event_role(event_id, 'coordinator'))
with check (public.has_event_role(event_id, 'coordinator'));

do $$
begin
  alter publication supabase_realtime add table public.transfers;
  alter publication supabase_realtime add table public.transfer_events;
  alter publication supabase_realtime add table public.driver_locations;
  alter publication supabase_realtime add table public.incidents;
exception
  when undefined_object then null;
  when duplicate_object then null;
end;
$$;
