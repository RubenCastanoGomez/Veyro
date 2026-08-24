# Mobile Functional Completion

Date: 2026-08-24
Initial commit: `709fb95`
Branch: `feature/mobile-functional-completion`

## Conclusion

The repository implementation is functionally complete for the defined mobile
scope:

- Driver: complete.
- Client: complete.
- Coordinator: complete for the mobile-light scope.
- Shared mobile platform: complete, with external delivery/release checks called
  out below.

This statement is bounded by the evidence in
`MOBILE_FINAL_TEST_MATRIX.md`. It is not a claim that iOS native execution,
physical-device soak, external push delivery or store release have passed.

## Work completed in this phase

- Audited routes, screens, repositories, BFF endpoints, RPCs, RLS, Realtime,
  encrypted storage, outbox, notifications, maps and routing against code.
- Added consistent headers, translated status badges, loading/error/empty states,
  destructive confirmations and mobile-friendly form controls.
- Completed the Client request experience with approved event locations,
  schedule, capacity, flight data, notes, encrypted draft and idempotent submit.
- Added Coordinator driver detail and improved operational transfer, incident and
  map feedback without expanding the light-mobile scope.
- Consolidated incident resolution into one server-only use case shared by web
  and mobile.
- Hardened BFF requests against indefinite waits and made private-cache writes
  non-blocking for successful network responses.
- Corrected native tracking restoration after an app restart/force-stop.

## Bugs corrected

### Incident consistency

Coordinator incident resolution could update the incident while leaving the
driver's active-incident linkage or operational status inconsistent. The web
action and mobile BFF now call the same server-only resolution service. A
regression test verifies incident, driver and transfer-event behavior together.

### Cache-blocked rendering

A successful BFF response waited for SQLCipher persistence before returning data
to React Query. SQLite contention could therefore look like an endless detail
spinner. Cache persistence is now best-effort after network success, while cache
read/fallback behavior is preserved.

### Missing request timeout

Mobile BFF calls could wait indefinitely when the local Next server was absent.
They now abort after 15 seconds and return a sanitized, retryable timeout error.

### Tracking restoration

Expo TaskManager registration persisted after force-stop even when native
location updates had stopped. Veyro used task registration as the running signal,
so the Home could say tracking was active without receiving GPS. It now uses
Expo Location's native `hasStartedLocationUpdatesAsync` state. The fix was
verified by force-stop/restart, Android foreground service, simulated GPS,
secure RPC upsert and Home freshness changing to `Live`.

## Android API 36 smoke

Executed with the local development build, Metro and local Next BFF:

- Coordinator: login, multi-event selection, overview counts, Live Map tiles and
  markers, selected-driver sheet/route failure state, transfer list/detail,
  drivers list/detail and logout.
- Client: login, Home, approved-location request form, active/upcoming/history,
  safe transfer detail/live status/nearby aggregate/notes and logout.
- Driver: login, Home, incidents and approved incident type selector, start shift,
  foreground/background permission flow, foreground tracking notification,
  force-stop/restart recovery, GPS upsert, `Live` freshness, end shift and logout.

The GPS smoke used a temporary emulator test provider because this AVD did not
apply `adb emu geo fix` while its normal provider was idle. The provider was
removed after the test. Supabase recorded one current point and ending the shift
preserved it while marking the shift completed and driver off shift.

## Automated validation

Final command results and counts:

- Frozen install: `PASS`, lockfile unchanged.
- TypeScript web/packages/mobile: `PASS`.
- Vitest: `PASS`, 43 files and 266 tests.
- Jest mobile: `PASS`, 33 suites and 110 tests, zero snapshots.
- ESLint: `PASS`, zero warnings.
- Prettier: `PASS`, all matched files.
- Expo Doctor: `PASS`, 20/20 checks.
- Expo config: `PASS`, development identifiers and native plugins resolved.
- Expo export Android: `PASS`, 1,826 modules.
- Expo export iOS: `PASS`, 1,705 modules.
- Next.js Webpack build: `PASS`, production routes generated.
- Secret scan: `PASS`, 598 repository files checked.
- Dependency audit: two upstream `high` advisories for transitive
  `image-size@2.0.2`. The registry still publishes `2.0.2` as latest and does
  not contain the advisory's patched `2.0.3`; no unsafe override was added.

The protected PR review additionally verified and corrected event-timezone
conversion for scheduled Client requests, disjoint Active/Upcoming lists,
encrypted draft hydration gating and cancellation of already-aborted API
requests. The complete validation above was repeated after those changes.

## Database and security evidence

- `driver_locations` duplicate groups by event/driver: zero.
- Active `driver_shifts` duplicate groups by event/driver: zero.
- Notification dedupe duplicate groups: zero.
- Public tables without RLS: zero.
- Mobile screens do not import service role, TomTom, Supabase table rows or server
  modules directly.
- Client contracts do not expose global driver locations.
- No migration or RLS relaxation was required in this phase.

## External blockers

- Native iOS smoke and iOS background tracking.
- Real Android physical long-duration background/battery soak.
- Real APNs/FCM delivery and provider credentials.
- Production notification scheduler deployment.
- Real external mailbox checks.
- Supabase production Auth checks: leaked-password protection, CAPTCHA, SMTP,
  Coordinator MFA and recovery redirect allowlist.
- Physical TalkBack/VoiceOver, Dynamic Type and final ergonomic evaluation.

## Known non-blocking observations

- Supabase Auth can emit an occasional zero-timeout `processLock` warning during
  concurrent token refresh. No auth failure or stale session was observed. The
  implementation retains the current official React Native `processLock`
  approach instead of replacing it speculatively.
- Dependency audit status is recorded by the final run. The known transitive
  `image-size@2.0.2` issue must not be hidden with an unsafe override if the Expo
  dependency tree still has no compatible upstream resolution.

## Next stage

Proceed only to final UI/UX polish and then production QA/store preparation.
CarPlay remains a separate future discovery track.
