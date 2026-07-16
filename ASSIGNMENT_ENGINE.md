# Automatic Assignment Engine

## Scope

Veyro automatically evaluates a newly created transfer and either assigns the
best viable driver and vehicle or moves the transfer to `needs_attention`.
Manual coordinator assignment remains available as an explicit override.

The decision is split into two layers:

- `src/lib/assignment-engine` contains pure filtering, routing, agenda, risk,
  and scoring logic.
- `src/features/operations/automatic-assignment.ts` loads event-scoped data,
  persists attempts and explanations, and calls the atomic database claim.

## Eligibility

A candidate must have an active driver membership for the event, an active
shift, an operational status, no active incident, an assigned operational
vehicle, enough passenger/luggage capacity, and a usable current location.

Location age is handled as follows:

- 0-2 minutes: no penalty.
- over 2 and up to 5 minutes: 3-point penalty.
- over 5 and up to 10 minutes: 10-point penalty.
- over 10 minutes: rejected.

## Agenda And Buffers

The engine considers the driver's current/previous active transfer and the
next scheduled transfer. It estimates travel from the prior drop-off or current
driver position, then verifies that the proposed service still leaves the next
pickup viable.

Default buffers are:

- standard pickup: arrive 5 minutes early;
- airport/flight pickup: arrive 10 minutes early;
- after each drop-off: reserve 10 minutes before the next movement.

Immediate requests use a 45-minute maximum pickup window because arriving
before a request created "now" is impossible.

## Routing

The pilot routing provider is TomTom Routing API. It calculates the fastest
route over the road network with `traffic=true`, current or predicted traffic
for the estimated departure time, and normalized distance and duration. The
provider also records traffic delay and no-traffic duration in assignment
metadata when TomTom returns them.

Configuration:

```env
ROUTING_PROVIDER=tomtom
ROUTING_FALLBACK_PROVIDER=none
TOMTOM_ROUTING_API_KEY=your-server-side-key
TOMTOM_ROUTING_API_URL=https://api.tomtom.com/routing/1
```

The key is server-only and must never use a `NEXT_PUBLIC_` prefix. TomTom
requests are cached per coordinate pair and five-minute departure bucket during
each assignment. A leg whose origin and destination are effectively identical
is resolved as a zero-distance TomTom leg without making an invalid external
request. Provider errors and exhausted quotas leave the transfer in
`needs_attention` by default.

For deterministic offline development, Haversine remains available either as
the primary provider or as an explicit low-confidence fallback:

```env
ROUTING_PROVIDER=haversine
ROUTING_AVERAGE_SPEED_KMH=35
ROUTING_URBAN_FACTOR=1.25

# Or keep TomTom primary and enable a controlled fallback:
ROUTING_PROVIDER=tomtom
ROUTING_FALLBACK_PROVIDER=haversine
```

Fallback estimates persist `provider=haversine`, `confidence=low`, and the
sanitized `fallbackReason` in assignment metadata. Production should normally
keep `ROUTING_FALLBACK_PROVIDER=none` unless operations explicitly accept an
approximate ETA.

The asynchronous `RoutingProvider` interface can later use Google Routes,
Mapbox, HERE, or OSRM without changing candidate filtering or scoring.

## Scoring And Explanation

Lower scores are better. The score contains separate time, workload, risk, and
viability values. Risk penalties cover an active service, tight pickup or
future-transfer margins, airport service, and location age.

The selected transfer stores:

- `assignment_score`;
- pickup and drop-off ETA;
- routing provider, distance, and duration;
- structured `assignment_metadata` with score components, margins, location
  age, relevant adjacent transfers, and explanation codes.

Coordinator transfer details render this explanation. The internal score is
an operational aid, not a guaranteed road ETA.

## Concurrency

`claim_automatic_transfer_assignment` is a service-role-only PostgreSQL
function. It takes an advisory transaction lock for the event/driver pair,
locks transfer, driver, and vehicle rows, revalidates membership, shift,
capacity, incidents, and overlapping services, and then writes the assignment
atomically. If another request wins the claim, the service tries the next
ranked candidate. If none can be claimed, the transfer becomes
`needs_attention`.

## Failure Handling

No viable candidate is not a silent failure. Veyro records a failed
`transfer_assignment_attempts` row, an `assignment_failed` transfer event, the
rejection summary, and a translatable failure reason. The coordinator can then
use manual assignment controls or reject the request with a client-facing
reason. Rejected transfers are terminal: automatic retry, manual assignment,
driver queues, and active client lists exclude them. Email failure does not
roll back the rejection; delivery state remains visible to coordination while
the client sees the rejection in Veyro.

## Client Live Status

The client-facing nearby count reuses assignment eligibility inputs but returns
only an aggregate. It filters event membership, active shift, available or
standby status, incidents, current-location freshness, radius, vehicle state,
and required capacity. Haversine distance is intentionally used for this fast
radius check. The assigned driver's ETA is different: it uses the shared
server-side `RoutingProvider`, including TomTom traffic and the configured
fallback. Provider names, candidate data, and coordinates are not returned to
the client.

When the assigned driver moves from `driver_en_route` to `driver_arrived`, the
lifecycle RPC records the arrival once. The email worker claims the pending
delivery atomically, so retries or double clicks do not duplicate the client
notification.

## Assignment Engine Validation

The focused demonstration suite is in
`tests/assignment-engine/demo.test.ts`. It proves driver proximity, vehicle
capacity, stale locations, active and future transfer compatibility, airport
buffers, no-candidate handling, missing coordinates, protected manual/closed
transfers, and event isolation. Routing tests mock TomTom; CI never calls the
real API.

Run the deterministic suite with:

```bash
CI=true pnpm exec vitest run tests/assignment-engine
```

Run one deliberate real-provider smoke test with the server-only key from
`.env.local`:

```bash
pnpm routing:verify
```

The command prints provider, distance, traffic-aware duration, no-traffic
duration, traffic delay, and arrival ETA. It never prints the API key or the
signed request URL. See `TESTING.md` for scenarios A-O, database checks, and
the manual UI flow.

If a TomTom key was ever shared outside the local environment, regenerate it
in TomTom Developer Portal and replace it in `.env.local`.
