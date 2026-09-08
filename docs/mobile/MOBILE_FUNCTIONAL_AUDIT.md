# Mobile Functional Audit

## Phase 6 continuation - 2026-09-07

The inventory below is historical evidence from Phase 4. Current review and
release status are recorded in [Phase 6 system validation](../END_TO_END_SYSTEM_VALIDATION.md)
and [Codex review findings](../CODEX_REVIEW_FINDINGS.md).

Phase 6 verified the real development BFF/RPC primary lifecycle and notification
deduplication, added native request pickers, repaired cache ownership and late
responses, gated mandatory updates, made note replay transactional and scheduled
offline retries. No transfer state machine, assignment algorithm or RLS policy
was relaxed. A restricted note RPC migration was added and applied to development.

Driver Operations was checked on Android and iOS with off-shift/no-transfer data;
an unreadable local SQLCipher cache now recovers into a new initialized
generation without deleting the old database. Private-data purge stays on the
keyed connection. Error/empty states have regression coverage.

iOS native build, install, Metro, session restoration and interactive smoke for
Coordinator, Client and Driver passed on iPhone 17 Simulator. Native date/time
pickers and role maps were exercised. Physical iOS/GPS/push is not claimed.

Execution date: 2026-08-24
Initial commit: `709fb95`
Audit branch: `feature/mobile-functional-completion`
Environment: Expo SDK 57, React Native 0.86.2, Android API 36 emulator,
development Supabase project and local Next.js BFF.

## Method

The inventory was derived from Expo Router routes, screens, hooks, repositories,
BFF routes, shared services, migrations, RLS/RPC definitions, tests and a real
Android development build. `Complete` means implementation plus automated or
runtime evidence exists. `Partial` identifies a real external or product-scope
boundary. `Untested` is not used to imply success.

Smoke codes: `A36` = Android API 36 emulator in this phase, `AUTO` = automated
suite, `EXT` = external physical/provider validation.

## Shared platform

| ID    | Role | Function                    | Screen                | Backend                    | Persistence                 | Realtime            | Offline                  | Push           | Security                       | State    | Tests                 | Smoke    | Notes                                                                       |
| ----- | ---- | --------------------------- | --------------------- | -------------------------- | --------------------------- | ------------------- | ------------------------ | -------------- | ------------------------------ | -------- | --------------------- | -------- | --------------------------------------------------------------------------- |
| SH-01 | All  | Login/logout                | Login/Profile         | Supabase Auth              | Secure session adapter      | Auth events         | Existing session only    | N/A            | Auth state and role guard      | Complete | Auth/Jest             | A36      | All three demo roles logged in; logout returned to clean login.             |
| SH-02 | All  | Password recovery/reset     | Recovery/Reset        | Supabase Auth              | Secure session adapter      | Auth recovery event | No mutation offline      | N/A            | Valid recovery state required  | Complete | Recovery/Jest         | AUTO     | Real mailbox receipt remains external.                                      |
| SH-03 | All  | Bootstrap/session restore   | Bootstrap             | Session context BFF/Auth   | SecureStore                 | Auth lifecycle      | Controlled offline state | N/A            | No role tree before validation | Complete | Bootstrap/Jest        | A36      | Session and selected event restored after restart.                          |
| SH-04 | All  | Event selection/role switch | Select event          | Session context            | Encrypted preference        | Channels recreated  | Cache scoped/purged      | N/A            | Active membership required     | Complete | Event/Jest + security | A36      | Coordinator multi-event selector exercised.                                 |
| SH-05 | All  | Route guards                | Router layouts        | Session context            | None                        | N/A                 | Deny safely              | N/A            | Server role plus client guard  | Complete | Navigation/Jest       | A36      | Correct Driver/Client/Coordinator trees rendered.                           |
| SH-06 | All  | EN/ES and theme             | All                   | Shared i18n                | Non-private preference      | N/A                 | Available                | N/A            | No sensitive effect            | Complete | i18n/theme tests      | A36      | Internal enum strings are translated before display.                        |
| SH-07 | All  | Connectivity                | Global banner         | NetInfo                    | In-memory                   | Reconcile on online | Central status           | N/A            | No auth inference              | Complete | Network/Jest          | A36      | One provider; no screen-level listeners.                                    |
| SH-08 | All  | Private cache               | Data screens          | Repositories               | SQLCipher + SecureStore key | Refetch on change   | Read-only snapshots      | N/A            | User/event namespace and purge | Complete | Storage/Jest          | A36      | Cache writes no longer block successful API rendering.                      |
| SH-09 | All  | Outbox/conflicts            | Conflict panel        | Offline sync service       | SQLCipher                   | Refetch after ack   | Typed state machine      | N/A            | Auth/membership revalidated    | Complete | Outbox/Vitest         | AUTO     | Critical transfer commands stay online-only.                                |
| SH-10 | All  | Safe API errors             | Data/error states     | Mobile BFF                 | None                        | N/A                 | Retryable status         | N/A            | Correlation ID, sanitized body | Complete | API/Jest              | A36      | Requests now time out after 15 seconds instead of spinning forever.         |
| SH-11 | All  | Required update             | Upgrade required      | Version policy BFF         | Query cache                 | Refetch             | Last decision only       | Deep link safe | Semver/platform validation     | Complete | Version/Jest          | AUTO     | No minimum production version is invented.                                  |
| SH-12 | All  | Push foundation             | Notification observer | Registration/outbox/worker | Device installation         | Refetch on open     | Not source of truth      | Internal flow  | Minimal payload, dedupe        | Partial  | Push/Vitest           | AUTO/EXT | External APNs/FCM delivery and scheduler deployment are blocked externally. |

## Driver

| ID    | Role   | Function                       | Screen          | Backend            | Persistence                | Realtime                    | Offline                  | Push                    | Security                                      | State    | Tests               | Smoke | Notes                                                                    |
| ----- | ------ | ------------------------------ | --------------- | ------------------ | -------------------------- | --------------------------- | ------------------------ | ----------------------- | --------------------------------------------- | -------- | ------------------- | ----- | ------------------------------------------------------------------------ |
| DR-01 | Driver | Operational home               | Home            | Driver RPC/service | Private cache              | Driver channel              | Cached read              | Assignment hints        | Own driver/event                              | Complete | Driver tests        | A36   | Shift, vehicle, incident, transfer and location state rendered.          |
| DR-02 | Driver | Start/end shift                | Home            | Idempotent RPCs    | `driver_shifts`            | Shift updates               | Online-only              | N/A                     | `auth.uid`, membership, active transfer guard | Complete | Shift/RLS tests     | A36   | Start, permission handoff, duration and end verified.                    |
| DR-03 | Driver | Current/upcoming/history       | Transfers       | Driver RPCs        | Private cache              | Assigned transfer changes   | Cached read              | Assignment change       | Assigned driver only                          | Complete | Pagination/security | A36   | Lists and empty states exercised.                                        |
| DR-04 | Driver | Transfer detail/notes/flight   | Detail          | Driver RPC         | Private cache              | Transfer updates            | Cached read              | Change hint             | Assigned transfer only                        | Complete | Driver security     | A36   | Notes are read-only.                                                     |
| DR-05 | Driver | Lifecycle actions              | Detail          | State-machine RPC  | DB + transfer events       | All roles refetch           | Online-only              | Domain outbox           | Expected state/idempotency                    | Complete | RPC/state tests     | AUTO  | No arbitrary status update exists in UI.                                 |
| DR-06 | Driver | Incident create/list/detail    | Incidents       | Incident RPC/BFF   | DB/cache                   | Own incidents               | Safe incident outbox     | Incident changes        | Own event/transfer                            | Complete | Incident/security   | A36   | Type is selected from an approved list, not free text.                   |
| DR-07 | Driver | Tracking permissions           | Home/system     | Expo Location      | Native permission state    | N/A                         | Controlled pending point | Foreground notification | Start only after shift intent                 | Complete | Tracking/Jest       | A36   | Foreground and background permissions granted manually.                  |
| DR-08 | Driver | Foreground/background tracking | Global task     | Location RPC       | Current row + secure state | Web/coordinator receive row | Last point, 5 min TTL    | Persistent FGS notice   | Active shift/install/sequence                 | Complete | Location/RPC tests  | A36   | Real Android task and foreground service observed.                       |
| DR-09 | Driver | Restart tracking recovery      | Home/provider   | Expo Location      | Task + secure state        | N/A                         | N/A                      | FGS                     | Native updates are authoritative              | Complete | Tracking regression | A36   | Fixed stale registered-task detection after force-stop.                  |
| DR-10 | Driver | Current location upsert        | Background task | Secure RPC         | One `driver_locations` row | Live Map                    | Last point only          | N/A                     | Reject replay/cross-event/off-shift           | Complete | RLS/RPC tests       | A36   | DB accepted simulated GPS with sequence 1; duplicate query remains zero. |
| DR-11 | Driver | Service map/route/ETA          | Transfer map    | Routing BFF        | Short query cache          | Transfer/location refetch   | Graceful unavailable     | N/A                     | Assigned transfer                             | Complete | Map/routing tests   | A36   | Map route shell previously smoke-tested; no mobile TomTom key.           |
| DR-12 | Driver | External navigation            | Transfer map    | OS schemes         | None                       | N/A                         | Safe fallback            | N/A                     | Coordinates/label only                        | Complete | Navigation/Jest     | AUTO  | Notes/client PII are not passed.                                         |
| DR-13 | Driver | Realtime                       | Driver tree     | Supabase Realtime  | Query cache                | Own scoped tables           | Refetch reconnect        | N/A                     | User/event filters + RLS                      | Complete | Realtime/security   | A36   | Cleanup occurs on logout/event switch.                                   |

## Client

| ID    | Role   | Function                        | Screen      | Backend                     | Persistence           | Realtime             | Offline                     | Push           | Security                       | State    | Tests                            | Smoke | Notes                                                                                  |
| ----- | ------ | ------------------------------- | ----------- | --------------------------- | --------------------- | -------------------- | --------------------------- | -------------- | ------------------------------ | -------- | -------------------------------- | ----- | -------------------------------------------------------------------------------------- |
| CL-01 | Client | Home/current/next               | Home        | Client BFF                  | Private cache         | Own transfer channel | Cached read                 | Status hints   | Own profile/event              | Complete | Client contracts                 | A36   | Real current and upcoming data rendered.                                               |
| CL-02 | Client | Transfer request                | Request     | Shared creation service/BFF | Encrypted draft       | Result refetch       | Draft only                  | Created event  | Ownership/event/Zod            | Complete | Idempotency/draft + server tests | A36   | Approved event location search/select, schedule, capacity, flight and notes exercised. |
| CL-03 | Client | Duplicate submission protection | Request     | BFF idempotency             | In-memory pending key | N/A                  | Same key on uncertain retry | N/A            | Server idempotency             | Complete | Idempotency/Jest + Vitest        | AUTO  | Key rotates after success or changed payload.                                          |
| CL-04 | Client | Active/upcoming/history         | Transfers   | Client BFF                  | Private cache         | Own transfers        | Cached read                 | N/A            | Own transfers only             | Complete | Contract/security                | A36   | Paginated Active/Upcoming boundaries are disjoint and server-enforced.                 |
| CL-05 | Client | Safe transfer detail            | Detail      | Client BFF                  | Private cache         | Own transfer         | Cached detail               | Deep link hint | Ownership/cross-client checks  | Complete | Client security                  | A36   | No internal assignment metadata or driver coordinates.                                 |
| CL-06 | Client | Notes edit                      | Detail      | Shared note service         | Transfer row          | Own transfer update  | Outbox only where safe      | Change hint    | Shared edit-state rule/version | Complete | Notes/security                   | A36   | Visible editor and pending/conflict feedback.                                          |
| CL-07 | Client | Cancel transfer                 | Detail      | Shared cancel command       | Transfer/event        | Own transfer update  | Online-only                 | Domain event   | Owner + allowed state          | Complete | Client/security                  | A36   | Destructive confirmation and no optimistic success.                                    |
| CL-08 | Client | Nearby aggregate                | Detail      | Live-status service         | None                  | Refetch              | Unavailable safely          | N/A            | Count only                     | Complete | Privacy tests                    | A36   | No list, IDs or locations returned.                                                    |
| CL-09 | Client | Driver/vehicle/ETA/live state   | Detail      | Routing/live-status BFF     | Query cache           | Own transfer         | Last safe snapshot          | Status hints   | Assigned driver safe DTO       | Complete | Live-status/routing              | A36   | Driver and vehicle are public projections only.                                        |
| CL-10 | Client | Rejection/public timeline       | Detail      | Client BFF                  | Transfer/event        | Own transfer         | Cached detail               | Domain hint    | Sanitized public reason        | Complete | Rejection tests                  | A36   | No internal candidate explanation shown.                                               |
| CL-11 | Client | Realtime/deep links             | Client tree | Supabase + observer         | Query cache           | Own transfers only   | Refetch reconnect           | Refetch entity | Auth/event/ownership           | Complete | Realtime/deep-link/security      | A36   | No `driver_locations` subscription.                                                    |

## Coordinator mobile light

| ID    | Role        | Function                     | Screen           | Backend                 | Persistence           | Realtime                   | Offline                      | Push              | Security                  | State    | Tests                      | Smoke | Notes                                                             |
| ----- | ----------- | ---------------------------- | ---------------- | ----------------------- | --------------------- | -------------------------- | ---------------------------- | ----------------- | ------------------------- | -------- | -------------------------- | ----- | ----------------------------------------------------------------- |
| CO-01 | Coordinator | Operational overview         | Overview         | Coordinator BFF         | Light cache           | Event channel              | Cached read                  | Risk hints        | Coordinator membership    | Complete | Coordinator contracts      | A36   | Real event counts loaded.                                         |
| CO-02 | Coordinator | Live Map                     | Live Map         | Coordinator BFF         | Light marker cache    | Locations/shifts/transfers | Last markers labelled stale  | N/A               | Active event only         | Complete | Map/security               | A36   | OpenFreeMap tiles and real markers rendered.                      |
| CO-03 | Coordinator | Selected driver route/ETA    | Live Map sheet   | Routing BFF             | Short cache           | Driver selection refetch   | Graceful unavailable         | N/A               | Driver in event           | Complete | Routing race tests         | A36   | One route; offline driver returned controlled unavailable state.  |
| CO-04 | Coordinator | Transfer lists/detail        | Transfers        | Coordinator BFF         | Light cache           | Event transfers            | Cached read                  | Operational hints | Coordinator/event         | Complete | Contracts/security         | A36   | Real list and detailed transfer rendered after cache fix.         |
| CO-05 | Coordinator | Notes/assignment/rejection   | Transfer detail  | Shared services         | Transfer/events       | Event refetch              | Online-only                  | Domain outbox     | Expected state/role/event | Complete | Assignment/rejection/notes | A36   | Confirmations and approved rejection reasons supplied.            |
| CO-06 | Coordinator | Incident list/detail/actions | Incidents        | Shared incident service | Incident/driver/event | Event incidents            | Cached read; commands online | Incident hints    | Coordinator/event/state   | Complete | Incident regression        | A36   | Resolution now clears driver incident state consistently.         |
| CO-07 | Coordinator | Driver list/detail           | More/Drivers     | Coordinator BFF         | Light cache           | Driver/shift/location      | Cached read                  | N/A               | Active event only         | Complete | Coordinator security       | A36   | Detail route added; shift, vehicle, transfer and freshness shown. |
| CO-08 | Coordinator | Realtime                     | Coordinator tree | Supabase Realtime       | Query cache           | Active event tables        | Refetch reconnect            | N/A               | Event filters + RLS       | Complete | Realtime/security          | A36   | Markers are keyed by driver and do not duplicate.                 |

## Cross-role and infrastructure findings

| ID     | Finding                                                                                                                           | Severity         | Result                                                                                                                                          |
| ------ | --------------------------------------------------------------------------------------------------------------------------------- | ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| FX-01  | Coordinator incident resolution updated incident and transfer event but could leave driver incident linkage/status inconsistent.  | High             | Fixed through one shared server-only resolution use case and regression test.                                                                   |
| FX-02  | Successful BFF responses could remain behind an awaited SQLCipher cache write.                                                    | High             | Fixed: persistence is best-effort after returning network data; regression test added.                                                          |
| FX-03  | BFF calls had no client timeout and could show an indefinite spinner when local Next was absent.                                  | High             | Fixed with a 15-second abort timeout and safe retryable 504 error.                                                                              |
| FX-04  | Registered Expo task was treated as active native tracking after force-stop.                                                      | High             | Fixed with `hasStartedLocationUpdatesAsync`; verified by restart, native service and GPS upsert.                                                |
| OBS-01 | Initial native bootstrap could overlap `getSession` and `refreshSession`, producing a zero-timeout auth lock and delayed startup. | Low              | Fixed by starting auto-refresh on initial active mount without a concurrent refresh; background-to-foreground still forces server revalidation. |
| OBS-02 | Android emulator GPS needed a temporary shell test provider; normal `adb emu geo fix` did not wake this AVD provider.             | Test environment | Test provider was removed after the run; application tracking and RPC passed once Android emitted a location.                                   |
| EXT-01 | Physical iOS/background behavior.                                                                                                 | External         | Simulator role, picker and map smoke passed; physical background GPS and battery validation still require an iPhone.                            |
| EXT-02 | Real APNs/FCM delivery and production scheduler.                                                                                  | External         | Repository pipeline is tested; provider setup/deployment remains external.                                                                      |
| EXT-03 | Long Android physical battery/background soak.                                                                                    | External         | Requires physical device and extended run.                                                                                                      |

## Supabase evidence

- Duplicate `driver_locations` groups by `(event_id, driver_id)`: `0`.
- Duplicate active shifts by `(event_id, driver_id)`: `0`.
- Duplicate notification dedupe keys: `0`.
- Public tables without RLS: `0`.
- Android GPS smoke updated the existing current row to latitude `39.650000`,
  longitude `2.750000`, sequence `1`; ending the shift preserved that row while
  setting the shift to `completed` and driver to `off_shift`.
- Security advisors still require human review of leaked-password protection and
  production Auth settings. No RLS relaxation was introduced in this phase.

## Acceptance

Critical functional failures: `0`
High functional failures after fixes: `0`
External blockers: physical iPhone/Android background and battery soak, assistive
technology review and external push/email delivery. These do not represent a
passed test and remain explicit in the final matrix.
