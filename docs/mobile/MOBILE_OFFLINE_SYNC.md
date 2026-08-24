# Veyro Mobile Offline Sync

## Storage

Private operational cache uses `expo-sqlite` with SQLCipher. A random database
key is generated per installation and stored in `expo-secure-store`. The key is
applied before any other database pragma. Local schema migrations are versioned;
WAL is enabled after the encrypted database is opened.

SQLite stores:

- event/role-scoped cached entities;
- outbox commands;
- sync metadata;
- non-submitted drafts.

It does not store service credentials, duplicate raw Auth tokens or sensitive
logs. Auth session storage remains in SecureStore.

## Outbox model

Each outbox item contains an ID, kind, entity/event scope, encrypted database
payload, idempotency key, expected version, attempts, retry time and timestamps.
States are:

- `pending`
- `sending`
- `acknowledged`
- `conflict`
- `failed`

Interrupted `sending` items become eligible after a bounded recovery interval.
Attempts increment only when delivery starts. A server version conflict is not
silently overwritten: the UI asks the user to refresh/discard the local change.

## Allowed offline mutations

Client note edits are queueable with the expected server version. Driver
location keeps its separate last-point-only strategy and never enters the
general outbox. Critical commands such as transfer creation, cancellation,
assignment, rejection and lifecycle transitions require connectivity.

## Reconciliation

There is one connectivity provider for the app (`online`, `offline`, `unknown`).
On recovery the app validates Auth and membership, isolates the active event,
replays permitted commands in deterministic order and refetches authoritative
entities. Retries are bounded and do not loop per screen.

Realtime has one coordinator per session/event. It performs subscription
cleanup, dedupe and refetch after reconnect. Switching event cancels queries,
closes channels and prevents an old-event frame from being rendered.

## Logout privacy

Logout stops tracking, unregisters push best-effort, closes Realtime, cancels
queries, removes the Auth session and purges the encrypted private database,
outbox and drafts. Theme, locale and a non-user installation identifier may
remain. Private data from one user cannot be shown to the next login.

## Native requirement

SQLCipher is a native dependency. Expo Go is not supported; every config-plugin
or SQLite native change requires a regenerated Development Build. Android and
iOS exports validate configuration. The Android API 36 Development Build was
compiled and installed with SQLCipher on 24 August 2026; Client data populated
the encrypted cache, logout purged private state and the following Coordinator
and Driver sessions did not render the previous user's data. Native iOS
data-at-rest behavior still requires a Development Build smoke.
