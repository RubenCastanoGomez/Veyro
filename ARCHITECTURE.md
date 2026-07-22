# ARCHITECTURE

## Overview

Veyro is a single Next.js application with multiple role-specific interfaces. The backend uses Supabase Auth, PostgreSQL, Row Level Security, and Realtime. Business rules are enforced server-side through Server Actions, Route Handlers, database constraints, and RLS policies.

## Application Layers

- `app/`: App Router pages, layouts, and route groups.
- `src/components/`: Shared UI and layout components.
- `src/features/`: Feature modules such as auth, transfers, drivers, and events.
- `src/server/`: Server-only actions and queries.
- `src/lib/`: Cross-cutting infrastructure such as Supabase, maps, realtime, and assignment engine.
- `src/types/`: Shared TypeScript domain and database types.
- `supabase/migrations/`: SQL migrations.
- `tests/`: Unit tests for isolated logic.

## Role Surfaces

- Client: request transfers and inspect assigned driver, vehicle, status, and ETA.
- Driver: manage shift, confirm services, update status, and report incidents.
- Coordinator: configure operations, supervise live activity, resolve exceptions, and manually override assignments.

## Security Model

Security is layered:

- Supabase Auth identifies the user.
- `profiles` stores the global default role.
- `event_memberships` grants event-scoped roles.
- RLS protects table access.
- Server-side guards protect routes and critical actions.
- Frontend role checks are only UX hints, never the source of truth.

## Realtime Model

Supabase Realtime is used for:

- Transfer lifecycle updates.
- Transfer history events and assignment confirmations.
- Driver current-location inserts and updates.
- Driver shift start/end updates.
- Incidents and alerts.
- Coordinator intervention state.

The current UI uses a small role-aware refresh component in `src/components/realtime/realtime-refresh.tsx`. It subscribes to published tables and refreshes server-rendered data when an allowed row changes. RLS still controls which rows each role can receive.

## Driver Tracking

The MVP uses browser geolocation from the driver dashboard. While sharing is active, the app upserts the current `driver_locations` row roughly every 15 seconds using the `(event_id, driver_id)` conflict key. A unique database constraint prevents duplicate current rows, and a trigger keeps the denormalized coordinates on `drivers` synchronized for operational screens and assignment scoring. Realtime listens for both the initial insert and subsequent updates.

Location history is deliberately outside the MVP. A future history feature must use a separate retention-managed table instead of changing the current-location contract.

## Driver Shift Model

`driver_shifts` records actual work sessions; `drivers` keeps the denormalized
current operational state. Authenticated, event-scoped RPCs start and end shifts
under row locks, calculate duration, reject cross-event access, and prevent
ending while a transfer is active. A partial unique index provides the final
concurrency guard against duplicate active sessions.

Availability consumers use the historical model's active row as a hard gate:
Live Map, automatic assignment, and nearby-driver aggregation all exclude a
driver without an active session. Realtime publishes `driver_shifts` and the
role shell refreshes only rows visible through RLS. Coordinator shift metrics
are assembled server-side in the event timezone.

Location visibility stays role-scoped: coordinators can supervise drivers for
their events, drivers can write their own location, and clients receive only a
safe aggregate plus calculated assigned-driver status/ETA. Clients do not read
`driver_locations` directly or receive exact unassigned-driver coordinates.

Client live transfer status is assembled server-side. It returns only an
event/client-scoped aggregate nearby-driver count, the assigned driver's ETA,
and public transfer state. Nearby availability uses a configurable radius and
Haversine distance for efficiency; assigned-driver ETA uses the shared
`RoutingProvider`. Clients never query `driver_locations` directly. The safe
endpoint refreshes every 30 seconds, while transfer Realtime updates surface
driver arrival immediately.

## Assignment Engine

Automatic assignment lives in `src/lib/assignment-engine`. It exposes pure functions for filtering, routing estimates, agenda validation, risk scoring, candidate selection, and chaining. This keeps tests fast and avoids coupling business logic to Supabase or a specific road-routing provider.

`src/features/operations/automatic-assignment.ts` loads only active event memberships, current driver locations, vehicles and planned transfers. Client transfer creation invokes it immediately; coordinator retry uses the same service. A service-role-only PostgreSQL function serializes event/driver claims and revalidates schedule and resource constraints before writing the assignment.

The current heuristic also considers luggage, capacity review, flight-related pickup buffers, post-drop-off buffers, location age, active services and future services. Capacity review rules are kept in `src/features/operations/capacity.ts` so transfer creation and tests use the same decision. See [ASSIGNMENT_ENGINE.md](./ASSIGNMENT_ENGINE.md).

An unresolved `needs_attention` transfer can be moved atomically to `rejected` only by a coordinator in the active event. The transition stores a controlled reason, a client-facing note, actor, timestamp, and email delivery state. The client UI reads the same transfer row, so rejection remains visible even when SMTP is unavailable.

Transfer service instructions reuse the nullable `transfers.notes` field. A
single Server Action validates the authenticated actor and active event, lets a
client update only their own pre-service transfer, lets a coordinator update
only the active event, and denies drivers. The administrative database client
then updates only `notes`; assigned-driver RLS remains read-only. Existing
transfer Realtime refreshes all three role surfaces, and audit metadata records
the actor role without duplicating note contents.

The existing `driver_arrived` transition records `driver_arrived_at` and
atomically creates one pending client notification. A conditional delivery
claim prevents duplicate email on double click; email failure does not roll
back the operational state, which remains visible through the client UI.

## Operations Board

The coordinator operations board lives at `/coordinator/operations` and renders through `src/features/operations/components/operations-overview.tsx`. It is deliberately separated from the page route so the final spreadsheet-inspired layout can be adjusted later without changing data fetching or guards.

## Operational Alerts

Coordinator alerts are calculated by pure rules in `src/features/operations/alerts.ts`. Pages fetch event data through Supabase, map rows into alert inputs, and render the resulting prioritized list. This keeps exception detection testable and avoids hiding operational rules inside UI components.

## Incidents

Drivers report incidents through a Server Action that validates ownership of the driver row and optional assigned transfer. The action creates an `incidents` row, marks the driver as blocked by `active_incident_id`, and records coordinator-intervention history on the transfer when applicable.

Coordinators manage incidents from `/coordinator/incidents`. Closing an incident clears the driver block and restores a driver status compatible with any active service.

## Metrics

Operational metrics are calculated in `src/features/operations/metrics.ts`. The first MVP metrics are derived from transfers, transfer history events, event locations, drivers, and vehicles. Assignment ETA and route distance use TomTom road routing with traffic when configured; aggregate historical metrics remain estimates where no persisted road route exists.

## Maps And Routing

The app uses an asynchronous provider interface rather than direct Google Maps calls. The pilot uses TomTom road routing with traffic, while tests and offline development can use deterministic mocks or the explicit Haversine fallback.

The coordinator Live Map uses:

- `src/features/operations/live-map.ts` for operational map modeling.
- `src/features/operations/map-provider.ts` for tile provider configuration and projection math.
- `src/features/operations/components/live-map-view.tsx` for interactive rendering.

The current provider uses public web tiles and supports standard, satellite, hybrid and terrain layers. A future Google Maps implementation can replace the provider without changing assignment or database logic.

Assignment ETA and distance use TomTom road routing when configured. The Live
Map selected-driver overlay also uses protected TomTom route geometry. It
targets pickup before arrival and drop-off after pickup, keeps only one selected
route visible, and caches unchanged requests briefly to avoid unnecessary API
calls. Geometry requests require coordinator access to the active event and are
rate-limited server-side.

## Location Geocoding

Event location creation and editing use a server-side geocoding abstraction in
`src/features/geocoding`. Development uses the free Photon demo service, which
supports search-as-you-type. A self-hosted Nominatim instance or Google
Geocoding API can be selected without changing the UI contract. Providers are
called only from protected route handlers under `/api/geocoding/*`. The UI
receives a normalized `GeocodedLocation`, never the raw provider payload.

The coordinator form stores formatted address metadata and operational
coordinates in `event_locations`. The marker can be dragged to the exact pickup
or drop-off point; this records `marker_adjusted=true` without changing the
selected address silently.

See [GEOCODING.md](./GEOCODING.md) and [LOCATION_MANAGEMENT.md](./LOCATION_MANAGEMENT.md).

## Standby, Capacity, And Flights

Standby mode is stored on `drivers` as `general_availability`, `scheduled_pickup`, or `shuttle_rotation`. Transfer capacity and flight context are additive fields on `transfers`. These additions avoid destructive schema changes and stay compatible with existing rows.

## Public Site

`/` is a public landing page. `/about`, `/how-it-works`, and `/contact` are independent public pages. Authenticated product access remains under `/login` and protected role route groups.

## Internationalization

The app uses a lightweight internal i18n layer in `src/i18n`.

- `messages/en.json` and `messages/es.json` contain translated copy.
- `app/layout.tsx` resolves the locale from cookie or `Accept-Language`.
- `I18nProvider` exposes `useT()` and `LanguageSwitcher` to client components.
- Routes are not localized in this phase; auth and role redirects keep their existing paths.

See [INTERNATIONALIZATION.md](./INTERNATIONALIZATION.md).

## Event Context

Authenticated operational routes now require an active event context. The context is persisted in the `veyro_active_event_id` cookie and validated server-side against active `event_memberships`.

The post-login flow is:

- zero active events: show `/select-event` empty state,
- one active event: set context automatically,
- multiple active events: show `/select-event` cards.

Operational role access is resolved from the selected event membership, not only from `profiles.role`. See [EVENT_CONTEXT.md](./EVENT_CONTEXT.md), [EVENT_MEMBERSHIP_MODEL.md](./EVENT_MEMBERSHIP_MODEL.md), and [EVENT_SELECTION_FLOW.md](./EVENT_SELECTION_FLOW.md).

## Authentication And Invitations

Supabase Auth remains the identity provider. Veyro separates account creation from operational access:

- `/register` creates a base account and requires email verification.
- `/forgot-password` and `/reset-password` use Supabase recovery callbacks.
- Driver onboarding uses `event_invitations` with one-time token hashes.
- Client event entry uses revocable `event_access_links` that can only grant the `client` role.
- `auth_audit_logs` records invitation acceptance, join-link use, and related auth-sensitive events.
- Email sending is isolated in `src/features/email/service.ts` so the MVP can run in no-provider mode, Gmail SMTP pilot mode, or Resend without changing business flows.

See [AUTHENTICATION.md](./AUTHENTICATION.md), [REGISTRATION_FLOW.md](./REGISTRATION_FLOW.md), [INVITATION_SYSTEM.md](./INVITATION_SYSTEM.md), and [EMAIL_DELIVERY.md](./EMAIL_DELIVERY.md).

## Email And Notification Boundary

Operational email is isolated in `src/features/email/service.ts`. Invitation,
rejection, and driver-ready workflows build typed English/Spanish HTML and text
templates, then call the configured provider. Business state is committed
before delivery where appropriate; a failed or disabled provider leaves a
durable UI/manual fallback rather than rolling back the operation.

Supabase Auth continues to generate and validate verification/recovery tokens.
Its Custom SMTP, Veyro templates, and redirect URLs are configured externally
in the Supabase Dashboard. SMTP, service-role, and routing secrets are
server-only.

## Design System

Theme tokens live in `app/globals.css` and `tailwind.config.ts`. Shared UI primitives live under `src/components/ui`. The shell and dashboard now use the Veyro glass-style design system with light/dark theme support.
