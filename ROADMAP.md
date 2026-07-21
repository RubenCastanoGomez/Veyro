# Veyro Roadmap

## Current Product Status

Veyro is **MVP feature-complete and ready for final manual QA**. The web feature
scope below is implemented. Production readiness is a separate milestone that
requires device, provider, deployment, deliverability, and security sign-off.

## Completed MVP

### Platform Foundation

- Next.js/TypeScript application with Supabase Auth, PostgreSQL, RLS, Realtime,
  migrations, typed domain/database models, and demo seed.
- Coordinator, driver, and client role surfaces.
- Active event selection, automatic single-event entry, multi-event switching,
  per-event roles, no-event/disabled states, and event data isolation.
- English/Spanish localization, responsive shells, and light/dark themes.

### Authentication And Access

- Login, logout, registration, verification/recovery callbacks, forgot/reset
  password, and safe redirect continuation.
- Driver invitations with hashed tokens, expiry, resend rotation, revocation,
  existing-user linking, and idempotent acceptance.
- Client join links with revocation/regeneration and client-only membership.
- Adapter-based operational email with Gmail pilot and manual-link fallback.
- Veyro Supabase Auth SMTP/template/callback setup documentation.

### Operational Resources

- Coordinator driver, vehicle, event-location, transfer, incident, alert,
  metrics, and operations-board workflows.
- Address autocomplete/geocoding, normalized metadata, draggable marker,
  reverse-geocoded hint, duplicate warning, and legacy-location compatibility.
- Current driver location upsert with one row per event/driver and Realtime
  coordinator refresh.

### Transfers And Assignment

- Immediate/scheduled standard and airport requests with passenger, luggage,
  capacity-review, and manual flight context.
- Automatic assignment using membership, shift, incident, vehicle, capacity,
  current location, active service, future schedule, and event constraints.
- Standard/airport buffers, active-service chaining, next-transfer protection,
  TomTom traffic-aware road routing, explicit Haversine fallback, persisted ETA,
  score, explanation, and atomic concurrency-safe claim.
- `needs_attention` outcomes and coordinator retry/manual assignment.
- Terminal coordinator rejection with client-facing reason and notification.

### Live Operations

- Driver shift/standby/location, transfer lifecycle, pickup arrival, completion,
  and incident reporting.
- Persistent driver work sessions, worked-hour metrics, and active-shift gates
  for Live Map, assignment, and nearby availability.
- Coordinator Live Map with current markers, event locations, filters, search,
  map types, Realtime updates, and selected-driver TomTom route geometry.
- Shared natural map zoom and contained wheel/trackpad/pinch gestures.
- Client own-transfer status, safe nearby-driver aggregate, assigned-driver ETA,
  rejected state, and idempotent driver-ready notification.

### Quality And Documentation

- Deterministic automated coverage for auth, security contracts, invitations,
  geocoding, maps, driver current locations, assignment/routing, rejection,
  notifications, client live status, and UI configuration.
- Webpack production-build verification path.
- Complete feature overview and final manual QA matrix.

## Final QA Phase

The release-candidate task is to execute
[FINAL_TEST_PLAN.md](./FINAL_TEST_PLAN.md) and record evidence.

- Validate full coordinator, driver, and client workflows in separate sessions.
- Validate iPhone/Android, tablet, laptop, 1440 px, and 1920 px layouts.
- Validate real wheel, trackpad, touch, pinch, geolocation, and marker drag.
- Validate real invitation, rejection, and driver-ready emails.
- Validate Supabase Auth Custom SMTP/templates and verification/recovery links.
- Validate TomTom distance/traffic/ETA through `pnpm routing:verify`.
- Regenerate any TomTom key that was shared outside approved secret storage.
- Validate target Supabase migrations, RLS, Realtime, current-location upsert,
  assignment metadata, rejection metadata, and notification idempotency.
- Run the full test/type/lint/format/Webpack build battery after final QA fixes.

Exit wording for this phase:

```text
MVP manually validated in the target environments.
```

Do not use `production-ready` until the deployment-readiness items below are
also complete.

## Production Readiness

- Deploy to the confirmed production domain and configure exact Supabase Site
  URL/redirect allowlist.
- Move email to the official Veyro domain/provider and configure SPF, DKIM,
  DMARC, Reply-To, bounce/complaint handling, and monitoring.
- Confirm TomTom/geocoding quotas, billing, rate limits, alerting, and fallback
  policy for expected volume.
- Review service-role and provider secret storage/rotation.
- Establish backups, migrations/rollback procedure, logs, observability,
  incident response, privacy/retention policy, and security review.
- Run production smoke tests without demo credentials/data.

## Next Versions

### Mobile And In-Vehicle

- Native iOS/Android driver application.
- Background location permissions and resilient tracking.
- Push notifications.
- Turn-by-turn navigation, CarPlay, and Android Auto.

### Routing And Mobility Intelligence

- Historical route/location table with explicit retention.
- Advanced route optimization and multi-transfer planning.
- Traffic/provider observability and routing-provider failover policies.
- Geofencing and automated arrival detection.
- Live flight-status API and disruption handling.

### Commercial And Administration

- Organization/platform administration and richer member management.
- Official Veyro domain/email and production transactional provider.
- Billing, subscriptions, invoices, and tenant plans.
- Advanced analytics, exports, SLA reporting, and audit tooling.
- VIP/client priority policies and configurable service classes.
- Client/operations communication channels such as push, SMS, or WhatsApp.
