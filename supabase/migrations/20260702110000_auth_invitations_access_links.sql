create table if not exists public.event_invitations (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  email text not null,
  normalized_email text not null,
  role public.app_role not null,
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'expired', 'revoked')),
  token_hash text not null unique,
  expires_at timestamptz not null,
  invited_by uuid references auth.users(id) on delete set null,
  accepted_by uuid references auth.users(id) on delete set null,
  accepted_at timestamptz,
  revoked_at timestamptz,
  last_sent_at timestamptz,
  email_delivery_status text not null default 'pending'
    check (email_delivery_status in ('pending', 'sent', 'failed', 'not_configured')),
  email_delivery_error text,
  resend_count integer not null default 0 check (resend_count >= 0),
  preferred_locale text not null default 'en' check (preferred_locale in ('en', 'es')),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (normalized_email = lower(trim(email)))
);

create unique index if not exists event_invitations_pending_unique_idx
on public.event_invitations(event_id, normalized_email, role)
where status = 'pending';

create index if not exists event_invitations_token_hash_idx
on public.event_invitations(token_hash);

create index if not exists event_invitations_event_status_idx
on public.event_invitations(event_id, status);

create index if not exists event_invitations_email_status_idx
on public.event_invitations(normalized_email, status);

drop trigger if exists event_invitations_set_updated_at
on public.event_invitations;

create trigger event_invitations_set_updated_at
before update on public.event_invitations
for each row execute function public.set_updated_at();

create table if not exists public.event_access_links (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  role public.app_role not null default 'client' check (role = 'client'),
  status text not null default 'active'
    check (status in ('active', 'expired', 'revoked')),
  token_hash text not null unique,
  expires_at timestamptz,
  max_uses integer check (max_uses is null or max_uses > 0),
  use_count integer not null default 0 check (use_count >= 0),
  created_by uuid references auth.users(id) on delete set null,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists event_access_links_active_unique_idx
on public.event_access_links(event_id, role)
where status = 'active';

create index if not exists event_access_links_token_hash_idx
on public.event_access_links(token_hash);

create index if not exists event_access_links_event_status_idx
on public.event_access_links(event_id, status);

drop trigger if exists event_access_links_set_updated_at
on public.event_access_links;

create trigger event_access_links_set_updated_at
before update on public.event_access_links
for each row execute function public.set_updated_at();

create table if not exists public.auth_audit_logs (
  id uuid primary key default gen_random_uuid(),
  event_id uuid references public.events(id) on delete cascade,
  actor_user_id uuid references auth.users(id) on delete set null,
  subject_user_id uuid references auth.users(id) on delete set null,
  action text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists auth_audit_logs_event_created_idx
on public.auth_audit_logs(event_id, created_at desc);

create index if not exists auth_audit_logs_actor_created_idx
on public.auth_audit_logs(actor_user_id, created_at desc);

alter table public.event_invitations enable row level security;
alter table public.event_access_links enable row level security;
alter table public.auth_audit_logs enable row level security;

drop policy if exists "Event coordinators can read invitations"
on public.event_invitations;

create policy "Event coordinators can read invitations"
on public.event_invitations for select
to authenticated
using (public.has_event_role(event_id, 'coordinator'));

drop policy if exists "Event coordinators can create invitations"
on public.event_invitations;

create policy "Event coordinators can create invitations"
on public.event_invitations for insert
to authenticated
with check (
  public.has_event_role(event_id, 'coordinator')
  and invited_by = auth.uid()
  and role in ('client', 'driver', 'coordinator')
);

drop policy if exists "Event coordinators can update invitations"
on public.event_invitations;

create policy "Event coordinators can update invitations"
on public.event_invitations for update
to authenticated
using (public.has_event_role(event_id, 'coordinator'))
with check (public.has_event_role(event_id, 'coordinator'));

drop policy if exists "Event coordinators can read client access links"
on public.event_access_links;

create policy "Event coordinators can read client access links"
on public.event_access_links for select
to authenticated
using (public.has_event_role(event_id, 'coordinator'));

drop policy if exists "Event coordinators can create client access links"
on public.event_access_links;

create policy "Event coordinators can create client access links"
on public.event_access_links for insert
to authenticated
with check (
  public.has_event_role(event_id, 'coordinator')
  and created_by = auth.uid()
  and role = 'client'
);

drop policy if exists "Event coordinators can update client access links"
on public.event_access_links;

create policy "Event coordinators can update client access links"
on public.event_access_links for update
to authenticated
using (public.has_event_role(event_id, 'coordinator'))
with check (public.has_event_role(event_id, 'coordinator'));

drop policy if exists "Event coordinators can read auth audit logs"
on public.auth_audit_logs;

create policy "Event coordinators can read auth audit logs"
on public.auth_audit_logs for select
to authenticated
using (event_id is not null and public.has_event_role(event_id, 'coordinator'));
