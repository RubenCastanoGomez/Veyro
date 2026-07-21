# Veyro MVP Checklist

## Status

**MVP feature-complete. Ready for final manual QA.**

This status means the planned web features are implemented and covered by the
project's automated validation. It does not mean production-ready or fully
validated on every device/provider environment. Manual sign-off is tracked in
[FINAL_TEST_PLAN.md](./FINAL_TEST_PLAN.md).

## Completed

### Foundation And Access

- [x] Next.js/TypeScript web application with Supabase Auth/PostgreSQL/RLS.
- [x] Coordinator, driver, and client role surfaces.
- [x] Active event context with zero/one/multiple-event resolution.
- [x] Event-specific role resolution and cross-event isolation.
- [x] Coordinator operational sidebar without general Events administration.
- [x] English/Spanish UI and light/dark themes.
- [x] Responsive authenticated/public shells.

### Authentication And Onboarding

- [x] Login, logout, base registration, email verification callback.
- [x] Forgot/reset password callback flow.
- [x] PKCE `code` and OTP `token_hash` callback support.
- [x] Safe internal redirects and translated callback failures.
- [x] Driver invitation create, resend, revoke, expiry, and idempotent acceptance.
- [x] Existing-user linking without duplicate profiles/drivers/memberships.
- [x] Client join links scoped to active event and forced `client` role.
- [x] Hashed invitation/join tokens and auth audit records.
- [x] Adapter-based operational email plus no-provider manual fallback.

### Coordinator Operations

- [x] Driver, vehicle, location, and transfer management.
- [x] Alerts, incidents, metrics, operations board, and Live Map.
- [x] Driver invitation/delivery state management.
- [x] Manual assignment controls and automatic assignment retry.
- [x] `needs_attention` rejection with reason, note, actor, timestamp, and client
      notification state.
- [x] Rejected transfers excluded from assignment and active work surfaces.

### Locations And Maps

- [x] Address autocomplete through normalized server-side providers.
- [x] Photon free-development default, private Nominatim and Google options.
- [x] Automatic latitude/longitude and address metadata storage.
- [x] Draggable operational marker and reverse-geocoded hint.
- [x] Duplicate warnings and legacy-location compatibility.
- [x] Shared gradual map zoom and contained wheel/trackpad/pinch gestures.
- [x] Coordinator Live Map filters, search, map layers, markers, and Realtime.
- [x] Selected-driver TomTom route geometry with replacement, removal, and cache.

### Driver Operations

- [x] Shift start, standby selection, duration, and protected shift end.
- [x] Persistent `driver_shifts` history with one active session per
      driver/event and idempotent start/end.
- [x] Coordinator shift metrics for active sessions, worked hours, average
      duration, off-shift drivers, and recent history.
- [x] Off-shift drivers excluded from Live Map, automatic assignment, and
      nearby-driver counts without deleting their last location.
- [x] Browser geolocation sharing while the page is active.
- [x] One current `driver_locations` row per event/driver through upsert.
- [x] Driver current/upcoming transfer views and airport/flight context.
- [x] Confirm, en route, arrived, passenger onboard, and complete actions.
- [x] Idempotent pickup-arrival timestamp and client notification claim.
- [x] Driver incident reporting and coordinator resolution.

### Transfer And Assignment

- [x] Immediate/scheduled standard and airport transfer requests.
- [x] Passenger, luggage, capacity-review, route, and flight fields.
- [x] Automatic best-viable-driver assignment.
- [x] Membership, shift, status, incident, vehicle, capacity, location freshness,
      active-transfer, future-transfer, and event filters.
- [x] Standard/airport pickup margins and 10-minute post-drop-off buffer.
- [x] TomTom road/traffic ETA and explicit Haversine fallback option.
- [x] Atomic claim protecting concurrent event/driver assignments.
- [x] Persisted score, ETA, routing provider, explanation, and rejected candidates.
- [x] Safe `needs_attention` result when no candidate/routing is viable.

### Client Experience

- [x] Own-transfer dashboard, active view, detail, and history.
- [x] Rejected state with safe reason and coordination guidance.
- [x] Aggregate compatible nearby-driver count without driver list/coordinates.
- [x] Assigned-driver ETA through server-side RoutingProvider.
- [x] Driver-ready state and timestamp after pickup arrival.
- [x] Transactional notification attempt with durable UI fallback.
- [x] Cross-client and cross-event protection.

### Quality And Documentation

- [x] Demo seed with coordinator/client/driver/multi/no-event/disabled cases.
- [x] Deterministic tests for auth, invitations, geocoding, maps, operations,
      assignment, routing, rejection, driver location, client live status, and UI.
- [x] Technical validation commands documented.
- [x] Product feature overview created.
- [x] Final manual QA matrix created.

## Ready For Final Manual QA

The following are implemented but require environment/device evidence before a
deployed release can be declared fully validated:

- [ ] Execute every applicable row in [FINAL_TEST_PLAN.md](./FINAL_TEST_PLAN.md).
- [ ] Validate coordinator, driver, and client end-to-end flows with separate
      real browser sessions.
- [ ] Validate 390 px mobile, current iPhone/Android, tablet, laptop, 1440 px,
      and 1920 px layouts.
- [ ] Validate wheel, trackpad, pinch, map pan, and marker drag on real devices.
- [ ] Validate Photon/selected geocoder behavior and provider-failure fallback.
- [ ] Run one real `pnpm routing:verify` against the intended TomTom project.
- [ ] Validate Gmail/transactional email delivery with real test inboxes.
- [ ] Validate Supabase Auth Custom SMTP, Veyro templates, and callback URLs.
- [ ] Verify current-location upsert and no-duplicate SQL in the target project.
- [ ] Verify RLS smoke cases across anon/client/driver/coordinator sessions.
- [ ] Re-run the full technical battery after the last manual-QA fix.

## Out Of MVP Scope

- Native iOS/Android applications and background-native location tracking.
- CarPlay, Android Auto, and turn-by-turn navigation.
- Payments, invoices, subscriptions, and advanced tenant billing.
- Live flight status/provider integration.
- Historical driver route storage and retention management.
- Push, SMS, and WhatsApp notifications.
- Advanced route optimization, analytics, and VIP/client priority policies.
- Organization/platform administration UI.
- Final production domain/email identity and production infrastructure sign-off.

## Known Limitations

- Browser driver tracking requires the dashboard page to remain active and
  permission to remain granted.
- `driver_locations` stores current state only; no route history is retained.
- The public Photon service is best-effort and intended for low-volume
  development, not a paid production SLA.
- Public Nominatim is not used for autocomplete; the Nominatim adapter requires
  a private/self-hosted endpoint.
- TomTom quotas/availability are external; Haversine is approximate and must be
  explicitly enabled as fallback.
- Realtime refreshes server-rendered surfaces rather than maintaining a fully
  local granular event store.
- Flight data is manually entered and is not checked against a flight API.
- Gmail SMTP is suitable for development/pilot volume, not high-volume
  transactional delivery.
- Supabase Auth email branding and redirect URLs require Dashboard configuration
  in each environment.
- Production SPF, DKIM, DMARC, bounce handling, monitoring, backups, and
  rollback procedures remain deployment work.
