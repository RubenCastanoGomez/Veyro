# Mobile Driver Operations

## Scope

Veyro Mobile Phase 2 implements the operational Driver tree: Home, transfers,
incidents and profile. Authorization remains server-side. The app never accepts
a local role, driver ID, event ID or transfer status as authority.

## Navigation

```text
Driver
|- Home
|- Transfers
|  `- Detail
|     `- Map / route
|- Incidents
|  |- New
|  `- Detail
`- Profile
```

The role and active event are resolved by the Phase 1 bootstrap. Every screen is
inside `RoleGuard`, and logout clears Realtime channels, tracking state and
private query cache.

## Driver Home

Home reads explicit DTO fields only and presents:

- active shift, server start time and elapsed duration;
- assigned vehicle and operational status;
- network, tracking and location freshness;
- current and next transfer;
- passengers, luggage, flight data and service notes;
- active incident and the next allowed action.

`deriveDriverOperationalActivity()` in `@veyro/domain` produces the neutral
activity values used by mobile and web: off shift, offline, incident,
transporting, waiting, en route, shuttle rotation, standby, break or available.
Translated strings are never stored in PostgreSQL.

## Shifts

The existing `start_driver_shift(event_id)` and `end_driver_shift(event_id)`
RPCs remain the source of truth. They derive the actor from `auth.uid()`, check
the Driver membership and use server timestamps. Starting is idempotent and the
database unique partial index prevents two active shifts for one Driver/event.
Ending is blocked while a transfer is operationally active.

The app explains location use before starting. Tracking starts only after the
shift RPC succeeds. When ending, tracking stops only after the end RPC succeeds.
The last `driver_locations` row is retained; Live Map, assignment and nearby
counts use the active shift as the activity boundary.

## Transfers and state machine

The Driver can read only transfers assigned to their Driver record in the active
event. Queries select explicit safe fields and support current, upcoming and
paginated recent history.

The client does not write `status`. It calls
`mobile_driver_transition_transfer(event_id, transfer_id, command,
idempotency_key)`. The database validates actor, membership, assignment,
previous state and allowed command. The server function
`driver_allowed_transfer_actions` returns the commands shown by the UI.

Supported commands follow the existing domain lifecycle: confirm, start route
to pickup, mark arrived, passenger on board and complete. Duplicate command keys
return the stored receipt; mismatched reuse is rejected.

## Incidents

Drivers can list their event incidents, inspect a related incident and create a
validated report from Home, a transfer or the Incidents tab. Creation uses
`mobile_driver_create_incident`; it requires an active shift and rejects a
foreign transfer. Drivers cannot resolve incidents.

Incident reads and creation require connectivity. The app does not claim an
offline incident mutation queue; that belongs to the still-pending general
`MOB-027` outbox and avoids showing a false success.

## Realtime

One event-scoped Supabase Realtime channel watches the Driver's transfers,
vehicle assignment, shift and incidents. RLS remains the data boundary. Events
invalidate narrow TanStack Query keys, duplicate payloads are coalesced, and the
provider refetches after `SUBSCRIBED`. The channel is removed on event change,
unmount and logout. Drivers never subscribe to other Drivers' locations.

## Push notifications

The Profile screen explicitly registers an Expo Push token. Registration is
bound to the authenticated user and a per-installation ID. Push payloads contain
only an event ID, optional entity ID and generic event type; passenger, route,
phone and notes never appear on the lock screen. Opening a push revalidates Auth,
an active Driver event membership and entity access before navigation. If the
notification belongs to another valid Driver membership, the existing event
provider switches context before the detail query refetches the entity.

The web server claims outbox jobs through
`claim_mobile_notification_outbox()` and sends them through the Expo Push API.
`POST /api/internal/mobile-notifications` requires `CRON_SECRET`. Invalid tokens
are disabled and delivery attempts are recorded without logging tokens. On a
Vercel plan that cannot schedule frequent cron execution, use an authenticated
external scheduler; push is an alert, never the source of truth.

## Security

- Mobile uses only the Supabase publishable/anon key.
- Sensitive writes are `SECURITY DEFINER` RPCs with fixed `search_path` and
  explicit grants.
- Actor, Driver, event membership, assignment, active shift and expected state
  are checked in PostgreSQL.
- Command receipts provide idempotency without trusting client status.
- DTOs and Zod schemas reject unknown fields and invalid UUIDs/ranges.
- Cross-event, foreign-driver and replay cases have automated tests.
- Native tracking and push cleanup are best-effort during logout, but cleanup
  failure never prevents the authenticated session from being closed.
- The routing BFF has an application limiter and the deployed `/api` boundary
  uses the configured distributed Vercel Firewall rule. Direct Supabase RPCs
  additionally use authenticated ownership checks, advisory locks,
  idempotency/sequence constraints and platform limits; per-actor distributed
  quotas remain a production-hardening item if abuse telemetry requires them.

## Validation and limitations

Android API 36 locally compiled and installed the CNG Development Build with
the Phase 2 native modules. Migration `mobile_driver_operations` is applied to
the Veyro Supabase demo project. On 17 August 2026, the Development Build loaded
the restored Driver session/event and completed start shift, permission
reconciliation, current-location upsert, transfer detail, every allowed state
transition through `completed`, incident creation/detail, Service Map, route,
ETA, navigation-app selection, end shift and restart without a blank screen or
native-module error. End shift retained the last location row and removed the
active shift. Temporary transfer, receipt, notification and incident fixtures
were removed after the smoke.

The location RPC was additionally exercised with an authenticated Driver for
off-shift rejection, accepted point, replay rejection, second-installation
conflict, invalid coordinates, future timestamp and expired timestamp. The
active-transfer end-shift block is covered by the database implementation and
automated tests; a second remote transfer fixture was not created solely to
repeat that UI case.

iOS export is validated, but background tracking is not claimed as physically
tested until Apple provisioning and a real device are available. Android and
iOS both require a physical battery/background soak test before store release.
Real Expo push delivery requires EAS APNs/FCM credentials and a physical device.
The transfer DTO includes passenger reference, but no phone field is exposed:
the current data model has no explicitly authorized Driver contact field, so
mobile does not infer or leak one.

## Driver Mobile Functional Completion

The Driver role is feature-complete for the MVP boundary: auth/recovery and
event context, shift control, real current location, Home, stable cursor-based
transfer history, safe detail DTOs, lifecycle commands, notes/flight data,
incidents, event-scoped Realtime, MapLibre/OpenFreeMap, server-side route/ETA,
external navigation and privacy-safe push foundation. The next product phase is
Client Mobile; Driver work should now be limited to defects, device soak tuning
and store-readiness checks.
