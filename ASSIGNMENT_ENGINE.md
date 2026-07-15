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

The MVP routing provider is `haversine`. It estimates straight-line distance,
uses an average speed of 35 km/h, applies a 1.25 urban factor, and never returns
less than 3 minutes. Estimates are persisted with `confidence=low` in the
assignment metadata.

Configuration:

```env
ROUTING_PROVIDER=haversine
ROUTING_AVERAGE_SPEED_KMH=35
ROUTING_URBAN_FACTOR=1.25
```

The `RoutingProvider` interface can later be implemented with Google Routes,
Mapbox, HERE, or another road-routing service without changing candidate
filtering or scoring.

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
use the existing manual assignment controls.
