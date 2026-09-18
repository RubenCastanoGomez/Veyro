# Veyro v1 - Global End-to-End Acceptance

Execution date: 2026-09-18

Base commit: `647add2`

Validation branch: `qa/veyro-v1-e2e-acceptance`

Verdict: **PASS WITH LIMITATIONS**

Final Global Smoke: **PASS**

Veyro Web, Mobile, Supabase, the mobile BFF, RPCs, the assignment engine and
Realtime were exercised as one system. The release-candidate software paths
covered by simulators, browser automation and backend verification passed. The
remaining limitations require physical devices or external push delivery.

## Platforms

| Surface          | Environment                            | Result                      |
| ---------------- | -------------------------------------- | --------------------------- |
| Coordinator      | Chrome, local Next.js web              | PASS                        |
| Client           | iPhone 17 Simulator, iOS 26.5          | PASS                        |
| Driver           | Android Emulator API 36                | PASS                        |
| Backend          | Configured Veyro Supabase demo project | PASS                        |
| Physical iPhone  | Not tested                             | Pending external validation |
| Physical Android | Not tested                             | Pending external validation |

The shared event was `Mallorca ATP 250 Championship` using
`Europe/Madrid`. Secrets were loaded only from ignored local configuration and
were not printed or written to this report.

## Automated checks

| Check                            | Result         | Evidence                                             |
| -------------------------------- | -------------- | ---------------------------------------------------- |
| Web/packages/mobile TypeScript   | PASS           | All configured typechecks passed                     |
| Vitest                           | PASS           | 48 files, 288 tests                                  |
| Mobile Jest                      | PASS           | 42 suites, 187 tests                                 |
| ESLint                           | PASS           | Zero warnings                                        |
| Prettier                         | PASS           | Full workspace format check                          |
| Expo Doctor                      | PASS           | 20/20 checks                                         |
| Expo iOS export                  | PASS           | 1,723 modules                                        |
| Expo Android export              | PASS           | 1,857 modules                                        |
| Native iOS Development Build     | PASS           | Built, installed and launched in iPhone 17 Simulator |
| Native Android Development Build | PASS           | Built, installed and launched on API 36 emulator     |
| Next.js Webpack build            | PASS           | Next.js 16.3.4; 22 static pages generated            |
| Secret scan                      | PASS           | 632 repository files inspected                       |
| Dependency audit                 | PASS WITH RISK | 0 critical, 21 high, 6 moderate                      |

The Expo changes are the 16 official SDK 57 patch updates selected by
`expo install --fix`. Expo SDK and React Native remain on their existing major
versions. No unsupported override or dependency-major upgrade was introduced.

The remaining audit findings are transitive/upstream, primarily in Expo tooling
chains. They remain visible release risk, but are separate from the three E2E
product defects fixed in this acceptance. No unsafe override was added.

## Final Global Smoke

The final smoke used one new transfer named `VEYRO FINAL E2E SMOKE` and did not
refresh the Coordinator manually.

1. Android Driver started a shift. Supabase contained exactly one active shift.
2. Android emitted a recent Mallorca position. The existing current-location row
   was updated rather than duplicated.
3. Coordinator Live Map changed from 11 to 12 active drivers without refresh,
   rendered the TomTom base map and showed the new marker.
4. iOS Client selected approved pickup and destination locations, chose native
   date/time in the event timezone, entered a note and submitted the request.
5. The backend created one transfer and automatic assignment selected Driver
   200 with vehicle `DEMO001`.
6. Android received the same transfer and note without restart. iOS received the
   assigned Driver, vehicle and ETA. Coordinator received it without refresh.
7. Android executed `confirmed`, `driver_en_route`, `driver_arrived`,
   `passenger_on_board` and `completed` using the real allowed actions.
8. Client and Coordinator reflected every transition through Realtime. Client
   displayed the final transfer in History as completed.
9. Completion returned the Driver to available. Android ended the shift and the
   Coordinator Live Map returned from 12 to 11 active drivers without refresh.
10. Cold backend reads confirmed terminal state and relational consistency.

## Acceptance matrix

| Area                    | Result | Evidence                                                                   |
| ----------------------- | ------ | -------------------------------------------------------------------------- |
| Authentication          | PASS   | Three role sessions and restoration paths validated                        |
| Event context           | PASS   | Mallorca context consistent across all surfaces                            |
| Driver shift            | PASS   | Start, active state, completion and `ended_at` verified                    |
| Driver location         | PASS   | One current row, installation and monotonic sequence                       |
| Base map                | PASS   | TomTom rendered with visible attribution                                   |
| Map tiles               | PASS   | Same-origin BFF; 35 valid 256x256 tiles inspected; no OSM requests or 403s |
| Driver marker           | PASS   | Recent Mallorca position appeared while on shift                           |
| Transfer creation       | PASS   | Real iOS UI and one persisted transfer                                     |
| Automatic assignment    | PASS   | Driver 200 and `DEMO001`, score 29.6                                       |
| Notes                   | PASS   | Exact note visible to Client, Driver and Coordinator                       |
| Transfer lifecycle      | PASS   | Every allowed transition reflected across all surfaces                     |
| Completion              | PASS   | Client history, Coordinator terminal state and Driver availability         |
| Cancellation            | PASS   | Separate authorized cancellation regression passed                         |
| Realtime Client         | PASS   | Assignment and full lifecycle without refresh/restart                      |
| Realtime Driver         | PASS   | Assignment received without restart                                        |
| Realtime Coordinator    | PASS   | Shift, location, transfer and lifecycle without refresh                    |
| Network recovery        | PASS   | Offline protection, reconnect and event reconciliation                     |
| App restoration         | PASS   | Session/event/private state restoration validated                          |
| Idempotency             | PASS   | Creation, lifecycle and cancellation protections validated                 |
| RLS                     | PASS   | Live role-scoped probes and automated security coverage                    |
| Cross-user isolation    | PASS   | Foreign Client/Driver resources denied                                     |
| Cross-event isolation   | PASS   | Manipulated event/resource identifiers denied                              |
| Database consistency    | PASS   | No duplicate active shifts/locations or dangling assignments               |
| Client History          | PASS   | Final transfer shown as completed historical item                          |
| Final cold verification | PASS   | Transfer, assignment, shift, location, events and outbox inspected         |

## Cold verification

Transfer `1f736c2c-7e39-4a9a-9fd1-46e6cd25e0e2` finished as `completed` with
Driver 200, vehicle `DEMO001` and the exact Client note. The audit sequence was:

`transfer_created` -> `assignment_started` -> `driver_assigned` ->
`vehicle_assigned` -> `driver_confirmed` -> `driver_en_route` ->
`driver_arrived` -> `passenger_on_board` -> `transfer_completed`.

The assignment attempt was `confirmed` with the same Driver and vehicle. The
Driver finished `off_shift`; the last shift is `completed`, has `ended_at`, a
637-second duration, one installation ID and final sequence 44. There are zero
active shifts for Driver 200 and exactly one retained current-location row with
the same installation and sequence. The location was not deleted on shift end.

The final outbox has 17 rows with 17 distinct dedupe keys. Repeated notification
types target different audiences or state versions; no unexpected duplicate was
found. There are zero reserved drivers without another active transfer and zero
open E2E incidents.

Nineteen timestamp anomalies remain in fixed-ID demo transfers inherited from
before this acceptance. The current E2E transfers are coherent. Those inherited
QA records were deliberately not changed to manufacture a cleaner result.

## Bugs fixed

### VEYRO-E2E-001 - Coordinator Realtime JWT

- Severity: P1
- Symptom: Coordinator required a refresh to receive some operational changes.
- Root cause: PostgreSQL Realtime channels could subscribe before the current
  authenticated access token was applied to the Realtime client.
- Fix: synchronize the current session token before channel creation, update it
  on auth changes, and clean up both auth subscription and channel.
- Regression: PASS. Shift, map, assignment and lifecycle updates arrived without
  manual refresh; focused tests cover token present/missing behavior.

### VEYRO-E2E-002 - Cancellation driver availability

- Severity: P1
- Symptom: cancelling an assigned transfer could leave its Driver `reserved`.
- Root cause: terminal transfer updates did not release an on-shift reserved
  Driver after its final operational transfer disappeared.
- Fix: narrow event-safe trigger releases only the assigned on-shift Driver and
  only when no other active transfer still references that Driver.
- Regression: PASS. Real cancellation returned 200, propagated to Coordinator
  and Android, and changed the Driver from reserved to available.

### VEYRO-E2E-003 - OpenStreetMap tile 403

- Severity: P1
- Symptom: the Live Map displayed failed base tiles from the public OSM endpoint.
- Root cause: direct browser use of `tile.openstreetmap.org` was incompatible
  with the public tile usage policy and request configuration.
- Fix: standard/satellite/hybrid layers now use a validated same-origin BFF to
  TomTom. The private key stays server-side; coordinates/layers are bounded,
  upstream requests are fixed, cache headers are explicit and attribution is
  visible. Terrain retains the bounded Esri layer.
- Regression: PASS. TomTom rendered correctly, 35 tiles were inspected, no OSM
  browser request remained and no tile 403 occurred.

Bug totals: 3 found, 3 fixed, 0 P0 open, 0 P1 open, 0 P2 open, 0 P3 open.

## Additional regressions retained

- Network Recovery: PASS. Android protected private cached data, reconciled the
  Mallorca event and resumed without duplicate operations.
- App Restoration: PASS.
- RLS, cross-user and cross-event probes: PASS.
- Cancellation idempotency and database effects: PASS.
- Driver tracking: PASS with one current row and monotonic sequence.
- Notification provider delivery remains external; outbox creation/deduplication
  passed and the primary transaction never waited for provider delivery.

## Known limitations

- Physical iPhone and physical Android were not tested.
- Real GPS accuracy, extended background tracking, OEM restrictions and battery
  behavior require physical-device soak testing.
- Real mobile-network handoff and extended poor-network soak remain pending.
- APNs/FCM delivery to physical devices remains pending; only outbox behavior was
  accepted here.
- CarPlay is outside this release-candidate phase.
- Dependency audit retains 21 high and 6 moderate transitive findings, with no
  critical finding and no compatible safe upgrade selected in this phase.

## Release recommendation

**YES - release candidate with physical-device limitations.** The complete core
Client -> backend -> assignment -> Driver -> Coordinator -> lifecycle flow passed
on the required browser and simulators with zero open P0/P1 product defect.
Physical-device soak and real push delivery remain mandatory before store release.
