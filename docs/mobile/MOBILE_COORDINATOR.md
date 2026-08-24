# Veyro Mobile Coordinator

## Scope

Coordinator Mobile is deliberately operational and light. The web remains the
complete administration surface. The mobile tree contains:

- Overview: active/pending/attention transfers, Drivers on shift and incidents.
- Live Map: event locations, active Drivers, freshness and one selected route.
- Transfers: active, pending, needs-attention and recent paginated views.
- Transfer detail: operational data, public timeline and safe quick actions.
- Incidents: open, under-review and recent lists plus allowed transitions.
- More: Driver status list/detail, notifications, settings and logout.

## Authorization

Every route requires a valid Bearer JWT and an active Coordinator membership for
the selected event. Queries and commands scope the resource by `event_id` on the
server. The app cannot select another organization, event, Driver or transfer
by changing a client-side role or identifier.

Critical actions reuse server-side services:

- note update with expected version;
- attention transfer rejection;
- automatic assignment retry;
- incident review, resolution or dismissal.

No screen performs an arbitrary table update.

Incident resolution is shared with the web action through one server-only use
case. It updates the incident, clears the Driver's active-incident link,
restores the appropriate operational status and records the transfer event as
one business operation. This prevents web/mobile rule drift.

## Live Map and routing

The map uses MapLibre with OpenFreeMap. Only Drivers with an active event shift
and current location are returned. Fresh/stale/offline derives from the shared
location policy. Selecting a Driver requests one route through
`/api/mobile/v1/routing/coordinator-driver-route`.

Routing runs server-side through `RoutingProvider`; TomTom credentials never
enter the mobile bundle. Requests are event/role scoped, rate-limited, timed out
and cached briefly. Changing Driver cancels the previous request and replaces
the polyline.

The selected Driver panel shows operational activity derived from domain state,
not a translated database string.

## Realtime, cache and push

An event-scoped Coordinator channel invalidates overview, transfer, incident,
shift and map queries. Markers update by Driver identity, preventing duplicate
markers. Event changes and logout dispose subscriptions and private cache.

Overview, recent lists and map snapshots may be cached in SQLCipher for degraded
read-only use. Critical Coordinator commands remain online-only. Push covers new
requests, needs-attention transfers and incidents using generic non-PII payloads.

## Known limits

Advanced Driver/vehicle/event configuration, broad reporting and desktop-grade
filtering remain web-only by design. Real APNs/FCM delivery, prolonged offline
operation and native iOS execution require external/device validation.

## Android smoke evidence

The 24 August 2026 Android API 36 Development Build loaded the real demo event
and validated Overview aggregates, active/pending/needs-attention filters,
transfer detail and quick-action availability, incident lists/detail/actions,
the lightweight Driver list and logout. Live Map rendered event/Driver markers
with MapLibre/OpenFreeMap; selecting a Driver replaced the current polyline and
returned a server-side route plus ETA. All exercised BFF requests returned 200
and no provider credential entered the native bundle.

The functional-completion smoke also confirmed a controlled unavailable-route
state for an offline Driver and real Driver detail navigation. Transfer detail
network data is rendered before best-effort SQLCipher persistence, so cache
contention cannot hold the screen on an indefinite loader.
