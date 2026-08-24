# Veyro Mobile Features

## Product scope

Veyro Mobile is the native operational companion to the Veyro web platform.
It serves three event-scoped roles from one Expo application:

- Driver: executes assigned transport work and shares a current location while
  on shift.
- Client: requests and follows personal transfers without seeing operational
  data belonging to other users.
- Coordinator: handles time-sensitive operations through a deliberately light
  mobile surface. Advanced administration remains on the web application.

The application uses the same Supabase project, domain types, validation,
server-side business rules and event isolation as the web application.

## Shared capabilities

- Email/password authentication and secure session persistence.
- Password recovery through validated deep links and a guarded reset flow.
- Bootstrap states for offline, unauthorized and required-update outcomes.
- Event selection, one-event direct entry and role-specific route guards.
- Multi-event cache/query/Realtime cleanup before a new role tree is shown.
- EN/ES dictionaries and system light/dark mode.
- Typed API contracts shared with the web server.
- BFF errors with safe messages, correlation IDs and bounded request timeout.
- SQLCipher private cache with its key stored in SecureStore.
- Structured outbox, conflict state and centralized connectivity reconciliation.
- One Realtime owner per active role/event, with cleanup on event switch/logout.
- Device installation registration and notification outbox/delivery foundation.
- Server-driven supported, recommended-update and required-update decisions.

## Driver

### Operations

- Real home data: shift, elapsed duration, vehicle, operational state,
  connectivity, tracking freshness, current service, next service and incident.
- Idempotent start/end shift commands backed by server timestamps.
- End-shift protection while a transfer is active.
- Current, upcoming and recent transfer lists with stable pagination.
- Transfer detail with passenger count, baggage, flight information, service
  notes, locations, permitted contact data and server-authorized next actions.
- Lifecycle commands: confirm, route to pickup, arrive, passenger onboard and
  complete, constrained by the server state machine.
- Incident type selection, validated creation, list and detail visibility.

### Location and maps

- Foreground/background tracking through `expo-location` and a top-level
  `expo-task-manager` task.
- One current `driver_locations` row per driver/event; no mobile GPS history.
- Active-shift, membership, installation, monotonic sequence and timestamp
  validation in the database RPC.
- Adaptive intervals for active service, background and standby modes.
- One pending last point while offline, with a five-minute TTL.
- Native tracking recovery after application restart or force-stop.
- MapLibre/OpenFreeMap service map with driver, pickup and destination markers.
- Route geometry and ETA from the server-side RoutingProvider.
- External navigation via an installed compatible maps application.

## Client

### Request and transfer management

- Home with current transfer, next transfer and clear request action.
- Transfer request using approved event locations, date/time, immediate or
  scheduled service, passengers, baggage, flight information and notes.
- Vehicle-fit guidance and typed validation.
- Encrypted local draft that is not represented as a submitted transfer.
- Stable idempotency key across double taps, concurrent calls and retry after an
  uncertain response.
- Active, upcoming and history lists with pagination.
- Safe transfer detail and public timeline.
- Note editing and cancellation only when the shared server rules allow them.

### Live status and privacy

- Safe assigned-driver and vehicle information.
- Server-side ETA and public driver status.
- Aggregate nearby-driver count only; no list, IDs or driver coordinates.
- Realtime updates for the client's own transfers only.
- Rejected, en-route, arrived, onboard and completed public states.
- Cached personal detail for degraded read-only operation.

The client never queries `driver_locations` directly.

## Coordinator mobile light

- Overview of active transfers, pending transfers, attention-required work,
  drivers on shift and open incidents.
- Map-first Live Map with event locations, active-driver markers, freshness,
  driver activity, recenter and fit controls.
- One selected-driver route/ETA at a time with cancellation and graceful failure.
- Paginated transfer lists and operational transfer detail.
- Shared server actions for notes, assignment/reassignment and rejection.
- Incident lists, detail, review, resolution and dismissal using shared incident
  resolution logic.
- Driver list and detail with shift, vehicle, current transfer and location
  freshness.

Coordinator Mobile intentionally excludes invitations, event configuration,
location editing, vehicle administration and other desktop-oriented workflows.

## Security

- JWT and `auth.uid()` are authoritative; mobile-supplied role, driver or user
  identity is never trusted.
- Every BFF/RPC validates event membership, role, resource ownership and state.
- RLS remains enabled on exposed data and server-only queues revoke public and
  authenticated table access where appropriate.
- No service-role key, TomTom key, SMTP secret or provider credential is bundled.
- Driver location writes are shift-bound and reject cross-event, other-driver,
  replayed, stale, future and invalid-coordinate requests.
- Client DTOs exclude internal assignment metadata and global driver data.
- Logout clears auth, role/event state, Realtime, query memory, private cache,
  outbox, push registration and tracking while retaining only non-private
  preferences/installation identity where appropriate.

## Realtime, offline and push

- Driver receives only own shifts, assignments, incidents and permitted transfer
  changes.
- Client receives only own transfer changes.
- Coordinator receives operational tables scoped to the active event.
- Reconnect triggers a bounded refetch; screens do not add independent polling.
- Critical state changes are online-only; safe drafts/notes/incidents follow the
  documented outbox policy.
- Push is a hint, never the source of truth. A deep link revalidates auth, event,
  role and ownership before refetching the entity.
- External APNs/FCM delivery and production scheduler deployment remain release
  environment checks, not repository claims.

## Maps and routing

- Map tiles: MapLibre Native with OpenFreeMap.
- Routing/ETA: BFF to the server-side RoutingProvider.
- The mobile bundle contains no routing provider secret.
- Route requests have cancellation, timeout and short-lived cache behavior.
- Base maps remain usable without introducing a paid mobile map SDK.

## Current boundaries

- Native iOS smoke and iOS background tracking require Apple credentials/device.
- Long-duration Android physical battery/background tests require a real device.
- Real APNs/FCM and external mailbox delivery require provider configuration.
- Store submission, CarPlay and final premium visual polish are outside this phase.
