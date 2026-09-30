# Testing Veyro

## Validation Layers

Veyro uses four complementary forms of evidence:

1. Deterministic automated tests for business rules, security contracts, and
   configuration.
2. TypeScript, ESLint, and Prettier checks.
3. A production Webpack build.
4. Manual integrated QA across roles, external providers, browsers, and devices.

Passing automated checks does not automatically mark a manual row as passed.
The authoritative device/workflow matrix is
[FINAL_TEST_PLAN.md](./FINAL_TEST_PLAN.md).

## Full Technical Validation

Run from the repository root:

```bash
CI=true pnpm exec vitest run
CI=true pnpm exec tsc --noEmit
CI=true pnpm exec eslint . --max-warnings=0
CI=true pnpm exec prettier --check .
CI=true pnpm exec next build --webpack
```

All five commands must exit successfully before a validated commit. The
Webpack command is the required build evidence in restricted environments where
Turbopack cannot create its internal process/port.

Focused suites can accelerate investigation but do not replace the final full
run:

```bash
CI=true pnpm exec vitest run tests/assignment-engine
CI=true pnpm exec vitest run tests/auth
CI=true pnpm exec vitest run tests/geocoding
CI=true pnpm exec vitest run tests/operations
```

Automated tests use provider/email mocks. They must not send real email or call
TomTom/Photon/Google/Nominatim.

## Local Application Test

Start the app:

```bash
pnpm dev
```

Open:

```text
http://localhost:3000/login
```

Use a local/demo Supabase project with all migrations applied. Run
`pnpm seed:demo` only when the configured project is safe for demo data.

### Another Device On The Same Network

Run Next on a network-reachable interface when necessary, determine the current
local IP without committing it, and open:

```text
http://<LOCAL_IP>:3000/login
```

Both devices must be on a network that permits peer access. Firewall, VPN,
guest Wi-Fi isolation, and Next development-origin controls can block access.
Never assume or document one fixed IP.

## Final Manual QA

Execute [FINAL_TEST_PLAN.md](./FINAL_TEST_PLAN.md) in a dedicated demo/test
environment.

- Leave every row `Pending` until executed.
- Record date, tester, browser/device, and sanitized evidence.
- Use `Failed` for reproducible product defects.
- Use `Blocked` only for an identified external/environment dependency.
- Re-run affected workflows after a fix.
- Re-run all technical validation commands after the final change.

Minimum device coverage includes 390 px mobile, current iPhone/Android,
tablet, 13-inch laptop, 1440 px desktop, and 1920 px desktop. Email/Auth
callbacks should also be opened in a second browser or private window.

## TomTom Routing Verification

Automated assignment tests mock the `RoutingProvider`. One deliberate manual
smoke test verifies the real server-side TomTom integration:

```env
ROUTING_PROVIDER=tomtom
ROUTING_FALLBACK_PROVIDER=none
TOMTOM_ROUTING_API_KEY=your-local-key
```

```bash
pnpm routing:verify
```

The script prints provider, road distance, traffic-aware duration,
no-traffic duration/traffic delay when returned, and arrival ETA. It is blocked
in CI and must never print the key, signed URL, or provider response body.

If a TomTom key was shared outside approved secret storage, regenerate it in
TomTom Developer Portal and replace only the `.env.local`/deployment secret.

To test fallback behavior, explicitly configure:

```env
ROUTING_PROVIDER=tomtom
ROUTING_FALLBACK_PROVIDER=haversine
```

Haversine is approximate and not traffic-aware. With fallback set to `none`, a
routing outage should produce `needs_attention` instead of an unsafe automatic
assignment.

## Assignment Engine Evidence

The deterministic suites cover:

- closest viable driver versus merely closest driver;
- passenger/luggage capacity;
- stale/missing current location;
- active-transfer chaining and 10-minute post-drop-off buffer;
- compatible/incompatible future transfers;
- standard and airport margins with flight context;
- missing pickup/drop-off coordinates;
- no-candidate `needs_attention` outcomes and explanations;
- manual/closed/rejected transfer protection;
- event isolation and concurrent atomic claim;
- TomTom normalization and Haversine fallback.

Use [ASSIGNMENT_ENGINE.md](./ASSIGNMENT_ENGINE.md) for the algorithm and
[FINAL_TEST_PLAN.md](./FINAL_TEST_PLAN.md) for the manual scenarios.

## Email Verification

Verify connection without sending:

```bash
pnpm email:verify
```

Send one deliberate local test to a controlled address:

```bash
pnpm email:test --to test@example.com
```

Then test invitation, client access, rejection, and driver-ready flows from the
web. Check sender identity, language, links, fallback behavior, and absence of
technical metadata. Supabase Auth verification/recovery delivery is configured
separately in the Supabase Dashboard; see
[SUPABASE_AUTH_EMAIL_SETUP.md](./SUPABASE_AUTH_EMAIL_SETUP.md).

## Supabase Verification

Confirm all files in `supabase/migrations/` are applied in order. Review only a
demo/test project.

### Current Driver Location Upsert

The following query must return zero rows:

```sql
select event_id, driver_id, count(*)
from public.driver_locations
group by event_id, driver_id
having count(*) > 1;
```

Share several driver positions and confirm `recorded_at`, coordinates, and
`updated_at` change on one row for the same event/driver.

### Driver Work Shifts

After applying `20260721175545_driver_work_shifts.sql`, this query must return
zero rows:

```sql
select event_id, driver_id, count(*)
from public.driver_shifts
where status = 'active'
group by event_id, driver_id
having count(*) > 1;
```

Start a demo driver's shift twice and confirm there is one active row. End it
after completing active transfers and confirm `ended_at`, `duration_seconds`,
and `status = 'completed'`, while the matching `driver_locations` row remains.
Refresh Coordinator Metrics and Live Map: the history must remain visible in
Metrics while the ended driver disappears from active availability.

### Assignment And Routing Metadata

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

Metadata may contain safe score/explanation/routing values and rejected
candidates. It must not contain a TomTom API key or raw provider response.

### Rejection And Driver Arrival

For controlled demo records, verify:

- rejection state, reason/note, actor, timestamp, and client notification state;
- `driver_arrived_at` is set once;
- `client_driver_ready_notification_status` reaches the appropriate delivery or
  fallback state;
- repeating arrival creates no second critical event/notification;
- clients can see their durable state without direct `driver_locations` access.

## Secret And Git Checks

Before staging:

```bash
git check-ignore -v .env.local
git ls-files .env.local
git diff --check
git status
```

`git ls-files .env.local` must return nothing. Review staged content explicitly
and confirm it contains no service-role key, TomTom key, Gmail app password,
SMTP password, JWT secret, full token, or credentials.
