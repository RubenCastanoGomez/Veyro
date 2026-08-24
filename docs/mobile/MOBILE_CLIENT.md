# Veyro Mobile Client

## Scope

The Client tree provides the event-day flow without exposing operational data:

- Home with the current and next transfer.
- Idempotent transfer request from event locations.
- Active, upcoming and history lists with cursor pagination.
- Transfer detail with public timeline, notes, assigned Driver/vehicle and ETA.
- Notes editing and cancellation only while the server allows them.
- Event-scoped Realtime, safe push deep links and encrypted offline snapshots.

The mobile screen layer calls typed repositories. It does not import Supabase
tables and never writes `transfers` directly.

The Request screen selects approved event locations returned by the BFF. This
matches the current transfer schema, keeps mobile requests event-scoped and
avoids duplicating the Coordinator web geocoding workflow. The form includes
immediate/scheduled time, passengers, baggage, vehicle fit, airport fields,
notes and an encrypted local draft. A draft is never presented as submitted.

## Server boundary

Authenticated routes live under `/api/mobile/v1/client` and require a Bearer
JWT, an active Client membership and an explicit active event. Resource access
is scoped by both `event_id` and the authenticated user's Client ownership.

Important routes:

- `GET /home`
- `GET /locations`
- `GET|POST /transfers`
- `GET /transfers/:id`
- `PATCH /transfers/:id/notes`
- `POST /transfers/:id/cancel`

Creation uses `Idempotency-Key`, validates the request fingerprint and reuses
the existing assignment engine. Notes use `expectedUpdatedAt`; a concurrent
change returns a conflict instead of silently overwriting the server version.
Cancellation is a server command, not an arbitrary status update.

## Privacy

Client never reads `driver_locations`, the Driver list, assignment attempts or
internal metadata. The safe detail DTO includes only the assigned Driver and
approved vehicle fields when the transfer state allows it. Live status exposes
ETA and a nearby aggregate, not other Driver identities or coordinates.

## Realtime and push

One event-scoped transfer channel invalidates Client queries for assignment,
status, notes, vehicle, arrival, cancellation and completion. Reconnect performs
a refetch. Event change and logout dispose the channel.

Push payloads contain only event/entity identifiers and generic lock-screen
copy. Opening a push restores Auth, validates event membership and ownership,
then refetches the transfer.

## Offline behavior

Current/upcoming transfers and referenced locations are encrypted in SQLCipher.
Notes may enter the general outbox with an idempotency key and expected version.
Create and cancel remain online-only critical commands. A request draft may be
kept locally, but it is never represented as submitted.

## Validation

Automated coverage verifies cross-client and cross-event isolation, safe DTOs,
idempotent creation, conflict handling, Realtime cleanup, push deep links and
logout data purge. Android API 36 native smoke on 24 August 2026 validated real
Auth/event selection, Home, Request locations/form, Active/History pagination,
safe detail/live status, notes UI, Profile and logout against the demo BFF.
The longer request-to-completion journey across separate Client, Coordinator
and Driver devices and physical iOS validation remain pending release QA.

See `MOBILE_FINAL_TEST_MATRIX.md` for the distinction between automated,
Android-emulator and external-device evidence.
