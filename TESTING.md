# Testing

## Assignment Engine Validation

Automatic assignment has two complementary validation layers:

- deterministic Vitest scenarios with mocked routing;
- a deliberate local TomTom smoke test and UI/database verification against
  demo data.

CI tests never call TomTom or require a real API key.

### Deterministic Scenarios

Run:

```bash
CI=true pnpm exec vitest run tests/assignment-engine
```

The suite covers:

- A: the closest viable free driver wins;
- B: insufficient vehicle capacity rejects a nearby driver;
- C: a location older than the freshness limit is rejected;
- D: an active transfer can be chained after its drop-off and 10-minute buffer;
- E: an active transfer that cannot reach the pickup in time is rejected;
- F: a compatible future transfer remains protected;
- G: a future schedule conflict rejects the candidate;
- H: airport transfers use the larger pickup buffer and retain flight context;
- I: no viable driver produces `needs_attention` with rejection reasons;
- J: missing pickup or drop-off coordinates stop before routing;
- K: manual assignments are not overwritten;
- L: completed, cancelled, and otherwise closed transfers are untouched;
- M: driver, vehicle, location, and schedule data remain scoped by `event_id`;
- N: a real TomTom route is exercised only through the manual command below;
- O: Haversine fallback records low confidence and a sanitized reason, while a
  disabled fallback produces `routing_unavailable`/provider attention.

### Real TomTom Smoke Test

Configure only `.env.local`:

```env
ROUTING_PROVIDER=tomtom
ROUTING_FALLBACK_PROVIDER=none
TOMTOM_ROUTING_API_KEY=your-local-key
```

Then run:

```bash
pnpm routing:verify
```

The script sends one route request and prints:

- provider;
- road distance;
- duration with traffic;
- duration without traffic when available;
- reported traffic delay;
- arrival ETA.

It is blocked in CI and does not print the key, request URL, or response body.
If the key was ever shared outside the local environment, regenerate it in
TomTom Developer Portal and replace it in `.env.local`.

### Manual UI Flow

1. Prepare at least two active demo drivers with compatible vehicles and
   current locations.
2. Log in as a client and create a scheduled standard transfer between two
   geocoded event locations.
3. Confirm the result is `assigned` and inspect the coordinator detail for
   score, pickup/drop-off ETA, TomTom distance, traffic delay, and explanation.
4. Create a later airport transfer whose pickup matches the first drop-off.
5. Confirm the engine applies the post-drop-off and airport buffers and can
   create a `chained` assignment.
6. Log in as the assigned driver and confirm the upcoming service includes the
   flight number.
7. Create an intentionally impossible capacity request and confirm the
   coordinator sees `needs_attention` with a controlled capacity reason.

The July 2026 validation run observed:

- a standard transfer assigned automatically through TomTom;
- an airport transfer assigned as `chained` after a zero-distance adjacent leg;
- flight number and terminal persisted and visible on role surfaces;
- an impossible 99-passenger request left unassigned with
  `reassignment_reason=vehicle_capacity` and per-driver rejection metadata.

### Database Evidence

Use the Supabase SQL editor only in the local/demo project:

```sql
select
  id,
  status,
  assigned_driver_id,
  assigned_vehicle_id,
  assignment_type,
  assignment_score,
  routing_provider,
  routing_distance_meters,
  routing_duration_seconds,
  estimated_pickup_at,
  estimated_arrival_at,
  reassignment_reason
from public.transfers
order by created_at desc
limit 10;
```

```sql
select id, assignment_metadata
from public.transfers
where assignment_metadata <> '{}'::jsonb
order by created_at desc
limit 10;
```

For successful assignments, `assignment_metadata` contains the score,
explanation codes, rejected candidates, route-to-pickup estimate, service route,
adjacent transfer IDs, and traffic fields. For `needs_attention`, it contains
the sanitized reason and rejected candidates. No API key is stored in these
columns.

## Full Technical Validation

Run before committing:

```bash
CI=true pnpm exec vitest run
CI=true pnpm exec tsc --noEmit
CI=true pnpm exec eslint . --max-warnings=0
CI=true pnpm exec prettier --check .
CI=true pnpm exec next build --webpack
```
