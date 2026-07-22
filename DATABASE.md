# DATABASE

## Core Tables

- `organizations`
- `profiles`
- `event_memberships`
- `event_invitations`
- `event_access_links`
- `auth_audit_logs`
- `events`
- `event_locations`
- `vehicles`
- `drivers`
- `driver_vehicle_assignments`
- `driver_locations`
- `transfers`
- `transfer_events`
- `transfer_assignment_attempts`
- `incidents`

Supabase Auth owns password/session identity. `profiles.id` mirrors the Auth
user ID and is also the client identity used by `transfers.client_id`; there is
no separate client-password or client-auth table.

## Role Rules

- Clients can read and create their own transfers.
- Drivers can read their own driver profile, assigned vehicle, assigned transfers, and their own location rows.
- Coordinators can manage events where they have a coordinator membership.
- Driver locations are not globally visible to clients.

## Important Constraints

- Transfer origin and destination must belong to the same event.
- Vehicle capacity must be positive.
- Transfers require at least one passenger.
- Driver and vehicle status values are enforced with enums.
- Critical lifecycle changes are logged in `transfer_events`.
- `driver_locations` stores one current location per `(event_id, driver_id)` and syncs it to `drivers`.
- `incidents` stores driver or transfer exceptions and optional resolution metadata.
- Active driver incidents are referenced from `drivers.active_incident_id`.
- `transfers.luggage_count`, `fits_standard_vehicle`, and `requires_capacity_review` support conservative capacity handling.
- `transfers.is_flight_related` and related flight fields store user-provided airport pickup context.
- `drivers.standby_mode` separates general availability, scheduled pickup waiting, and shuttle rotation.
- Invitation and join-link tokens are stored as SHA-256 hashes, never as raw tokens.
- `event_invitations` prevents duplicate pending invitations for the same event, email, and role.
- `event_access_links` forces the role to `client`.
- `event_locations` stores formatted address metadata, provider place ids, and `marker_adjusted` while keeping latitude/longitude for maps, ETA, assignment and future navigation.
- `transfers.assignment_score`, routing fields, and `assignment_metadata` preserve the automatic decision without exposing provider payloads.
- `transfers.notes` is nullable shared service context. It accepts at most
  2,000 characters; client/coordinator updates run through an event-scoped
  Server Action and assigned drivers retain read-only access through existing
  transfer RLS.
- Automatic assignment is claimed through a service-role-only transaction lock so concurrent requests cannot reserve the same driver for overlapping services.
- `transfers.driver_arrived_at` records pickup arrival. Dedicated client-ready delivery fields make the email attempt idempotent without exposing driver-location rows.
- Transfer rejection fields store coordinator actor, safe reason/note,
  timestamp, and delivery state without exposing assignment internals to the
  client.
- Client-ready delivery uses `pending`, `sending`, `sent`, `failed`, or
  `not_configured` state as applicable. The transfer/arrival state remains
  durable even when delivery fails.

## Realtime Publication

The initial schema publishes these tables through Supabase Realtime:

- `transfers`
- `transfer_events`
- `driver_locations`
- `incidents`

## Map Data Privacy

The database model keeps driver location data role-scoped:

- coordinators can read driver locations for their events
- drivers can insert their own locations
- clients do not receive all driver locations

The live map is a coordinator-only UI and does not require additional tables.

Clients receive only an aggregate count calculated by an authenticated server
service for their own transfer. RLS is not widened: clients still cannot read
`driver_locations` directly or inspect unassigned drivers.

## Current Driver Locations

`driver_locations` intentionally stores only the latest known position for each
driver in each event. The application writes with an upsert on
`event_id,driver_id`; a unique constraint guarantees that repeated updates
cannot create history rows. `recorded_at` represents when the device measured
the position, while `updated_at` represents when Veyro last accepted an update.

Historical tracking is intentionally not stored in the MVP. If it is needed
later, it should use a separate `driver_location_history` table with explicit
retention and privacy policies.

After applying the current-location migration, this verification query must
return no rows:

```sql
select event_id, driver_id, count(*)
from public.driver_locations
group by event_id, driver_id
having count(*) > 1;
```

## Migration

Client transfer live status and idempotent pickup-arrival notification are
added by:

`supabase/migrations/20260716140000_client_transfer_live_status.sql`

The migration adds arrival/delivery metadata and hardens the existing driver
lifecycle RPC so only the assigned driver with an active event membership can
mark arrival. A repeated arrival call is a no-op.

The initial schema lives in:

`supabase/migrations/20260629120000_initial_schema.sql`

Additional transfer lifecycle SQL lives in:

`supabase/migrations/20260629153000_driver_transfer_lifecycle.sql`

Location geocoding metadata is added by:

`supabase/migrations/20260703110000_location_geocoding_metadata.sql`

The migration is additive, backfills `formatted_address` from the existing
address, labels legacy rows as `geocoding_provider=legacy`, and leaves the
existing coordinates intact.

Current driver-location storage is enforced by:

`supabase/migrations/20260714150000_driver_current_locations.sql`

The migration keeps the newest valid position per event and driver, removes
older duplicates, adds coordinate checks and a unique constraint, enables
driver-owned updates under RLS, and updates the latest-location trigger for
both inserts and updates.

Intelligent automatic assignment storage and concurrency are enforced by:

`supabase/migrations/20260714170000_intelligent_transfer_assignment.sql`

This migration adds assignment explanation/routing fields and the
`claim_automatic_transfer_assignment` RPC. The RPC is executable only by the
service role and atomically revalidates the transfer, driver membership, shift,
incident, vehicle capacity, and overlapping schedule.

Coordinator rejection storage and transition rules live in:

`supabase/migrations/20260716100000_add_rejected_transfer_status.sql`

`supabase/migrations/20260716101000_transfer_rejection_workflow.sql`

These migrations add the terminal `rejected` state, rejection actor/reason/note,
client email delivery state, an atomic `reject_attention_transfer` RPC, and a
stricter client cancellation policy. Only `needs_attention` can transition to
`rejected` through this flow.

Operational capacity, flight, and standby fields live in:

`supabase/migrations/20260630110000_transfer_capacity_flight_standby.sql`

This migration is additive, uses safe defaults, and keeps existing rows compatible.

Event context and membership status fields live in:

`supabase/migrations/20260702090000_event_context_memberships.sql`

This migration adds `status`, `joined_at`, and `updated_at` to `event_memberships`, updates RLS helper functions to require active memberships, adds membership lookup indexes, allows users to read organizations through active event membership, and blocks operational event creation/update policies for normal authenticated users.

Auth invitations, client join links, and auth audit logs live in:

`supabase/migrations/20260702110000_auth_invitations_access_links.sql`

This migration adds `event_invitations`, `event_access_links`, `auth_audit_logs`, token hash indexes, pending-invitation uniqueness, client-link role constraints, and RLS policies for coordinator-scoped management.

Auth hardening lives in:

`supabase/migrations/20260702130000_auth_phase_hardening.sql`

This migration restricts coordinator-created invitations to the `driver` role and revokes direct `token_hash` column reads from anon/authenticated clients. Server-side flows continue to use the service role for token validation.

Location geocoding metadata lives in:

`supabase/migrations/20260703110000_location_geocoding_metadata.sql`

This migration adds nullable address-normalization fields to `event_locations`, backfills legacy rows with their existing `address`, marks them as `legacy`, and adds an event/place id index for duplicate detection.

## Driver Work Shifts

Historical work sessions live in `driver_shifts`, added by
`20260721170000_driver_work_shifts.sql`. Each row stores event, driver, user,
actual start/end, calculated duration, status, and optional start/end current
coordinates. A partial unique index on `(event_id, driver_id)` where
`status = 'active'` guarantees one active session per driver/event.

`start_driver_shift(event_id)` and `end_driver_shift(event_id)` resolve the
authenticated driver through active event membership and are idempotent. Direct
table writes are not granted to authenticated clients. RLS permits owning
drivers and coordinators of the same event to read rows; clients and anon have
no access. `drivers.shift_started_at`, `drivers.shift_ends_at`, and `status`
remain the current operational projection for existing screens.

Ending a shift does not delete `driver_locations`. Live availability,
assignment, and nearby-driver aggregation require an active `driver_shifts`
row, so the last known position remains available for audit without presenting
the driver as working.

## Final MVP Database QA

Before release-candidate sign-off, verify the target test environment against
[FINAL_TEST_PLAN.md](./FINAL_TEST_PLAN.md), including migration order, RLS role
smoke tests, current-location duplicate SQL, assignment metadata, rejection
metadata, arrival idempotency, and notification state. Feature completeness
does not replace production backup, rollback, retention, or privacy review.
