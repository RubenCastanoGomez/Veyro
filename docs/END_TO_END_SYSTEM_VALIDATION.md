# End-to-End System Validation - Phase 6

Date: 2026-09-07. Base: `13904d1`; branch: `feature/e2e-system-hardening`.
Environment: local Next.js BFF, configured Veyro development Supabase, Expo
57.0.20 / React Native 0.86.3, Android API 36 and iPhone 17 Simulator.

**Status: core end-to-end scenario and native simulator smoke PASS.**
PR review and required checks remain publication gates.
Do not equate API/Realtime evidence with simultaneous visual observation in six
applications. Physical GPS, battery and real push delivery remain external.

## Executed development scenario

The controlled runner authenticated demo actors, prepared an active Driver shift
and current location, and invoked the real local BFF/RPC paths. No production
customer records were used. The final run completed these assertions:

| Scenario                           | Result | Evidence                                                                                                                              |
| ---------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| Client request and same-key retry  | PASS   | One transfer ID returned; real BFF creation and automatic assignment.                                                                 |
| Automatic assignment               | PASS   | Active shift, current location and a valid assigned driver.                                                                           |
| Cross-role assignment              | PASS   | Client/Coordinator BFF and Driver authorized read return the same ID and notes; safe assigned vehicle/Driver DTO.                     |
| Coordinator note update / Realtime | PASS   | Client and Coordinator subscribed clients each received an update without restart.                                                    |
| Incident lifecycle                 | PASS   | Driver creation, Coordinator review/resolution through real operations.                                                               |
| Transfer lifecycle                 | PASS   | Five transitions: assigned to confirmed, en route, arrived, onboard and completed.                                                    |
| History and audit                  | PASS   | Completed transfer appears in history; 11 transfer events observed.                                                                   |
| Needs attention and rejection      | PASS   | No suitable candidate fixture; rejection visible to Client; one rejection audit event.                                                |
| Cross-role security                | PASS   | Anonymous private endpoint denied; Client Coordinator access denied; foreign Coordinator event denied; Client global locations empty. |
| Database integrity                 | PASS   | One current location for prepared Driver/event; 19 notification rows with distinct dedupe keys.                                       |
| Cleanup                            | PASS   | Two temporary transfers and one incident removed; prepared Driver state restored.                                                     |

The runner is a local temporary validation tool, not a committed credential
fixture. Assignment edge cases (capacity, future conflict, airport buffers,
provider failures) are covered by the existing automated suites, not all by a
new remote fixture in this run. A 100-update remote GPS burst and simultaneous
six-screen UI observation were not repeated in Phase 6.

## Web / mobile consistency matrix

Legend: `API` means the role's authorized service/read was checked; `RT` means a
live subscribed update was observed; `AUTO` means automated contract/domain
coverage; `NOT RUN` means no corresponding visual interaction in this scenario.
These labels are deliberately not interchangeable with a UI PASS.

| Action     | Origin                                | Client Web | Client Mobile | Driver Web | Driver Mobile | Coordinator Web | Coordinator Mobile | Database     | Realtime |
| ---------- | ------------------------------------- | ---------- | ------------- | ---------- | ------------- | --------------- | ------------------ | ------------ | -------- |
| Create     | Client mobile BFF runner              | NOT RUN    | API           | NOT RUN    | API read      | NOT RUN         | API                | PASS         | AUTO     |
| Assignment | Shared assignment service             | NOT RUN    | API           | API read   | API read      | NOT RUN         | API                | PASS         | AUTO     |
| Confirm    | Driver RPC runner                     | NOT RUN    | API           | API read   | API read      | NOT RUN         | API                | PASS         | AUTO     |
| En route   | Driver RPC runner                     | NOT RUN    | API           | API read   | API read      | NOT RUN         | API                | PASS         | AUTO     |
| Arrived    | Driver RPC runner                     | NOT RUN    | API           | API read   | API read      | NOT RUN         | API                | PASS         | AUTO     |
| Onboard    | Driver RPC runner                     | NOT RUN    | API           | API read   | API read      | NOT RUN         | API                | PASS         | AUTO     |
| Complete   | Driver RPC runner                     | NOT RUN    | API history   | API read   | API read      | NOT RUN         | API                | PASS         | AUTO     |
| Notes      | Coordinator BFF runner                | RT data    | API + RT      | API read   | API read      | RT data         | API + RT           | PASS         | PASS     |
| Incident   | Driver RPC / Coordinator BFF          | N/A        | N/A           | API        | API           | NOT RUN         | API                | PASS         | AUTO     |
| Cancel     | Rollback note regression fixture only | NOT RUN    | AUTO          | NOT RUN    | AUTO          | NOT RUN         | AUTO               | Fixture only | AUTO     |
| Reject     | Coordinator BFF runner                | NOT RUN    | API           | N/A        | N/A           | NOT RUN         | API                | PASS         | AUTO     |

## Request Transfer and Driver Operations

- Location rows now separate name/address, provide spacing and selected-state
  feedback, and distinguish pickup from destination.
- Pickup and flight use native date/time controls. Event timezone conversion is
  retained; device-local picker values are wall-clock input, not backend instants.
- Draft hydration cannot overwrite edits; idempotency is retained.
- Driver Home handles off-shift, no-current-transfer, no-upcoming-transfer and
  API error/retry states. Unreadable local cache recovers into a verified new
  generation without deleting the original file. Private purge uses the keyed
  SQLCipher connection, which removed the native iOS `file is not a database`
  startup failure.

## Native validation

### Android API 36

Local development build installed successfully. Inspected Driver Home,
Client Home/detail/request/location sheet/date and time pickers, Coordinator
Overview/Live Map/selected Driver/detail/transfers/incidents. EN/light and
ES/dark were exercised. No extra operational records were created for images.
Screenshots remained temporary and are not versioned.

An OpenFreeMap style warning about invalid line geometry was observed. No app
route was active at that point; no application fatal exception was found. This
is retained as an observation, not hidden or presented as a proven app bug.

### iPhone 17 Simulator

Native build: **Build Succeeded, 0 errors, 2 warnings**. Development app installed,
Metro bundled successfully, Coordinator session/event restored, Overview rendered
with safe areas/icons and real data. Terminate/relaunch restored the same session.

Interactive smoke covered Coordinator Overview, Live Map, fit drivers, transfers,
transfer detail, incidents and More; Client Home, Request, location selector,
native date/time pickers and transfer categories; and Driver Home, transfer
history/detail, service map safe-unavailable state, incidents, incident type
selector and Profile. Login, logout and account switching were exercised without
creating operational data. This is Simulator evidence, not physical background
GPS, APNs delivery, battery or device accessibility validation.

## Automated validation ledger

- Frozen installation: PASS.
- Web / package / mobile TypeScript: PASS in the current validation cycle.
- Vitest: **45 files, 281 tests PASS**.
- Mobile Jest: **42 suites, 187 tests PASS**.
- Note transaction SQL: PASS with rollback; wrong actor/event, oversize, stale
  version, same-key replay, changed payload, late replay and one audit event.
- RPC grants: anonymous false; authenticated false; service_role true.
- ESLint: **PASS, zero warnings**.
- Prettier: **PASS**.
- Expo Doctor: **20/20 checks PASS**; public config PASS with secret-free values.
- Expo exports: **iOS 1,722 modules PASS; Android 1,856 modules PASS**.
- Next.js Webpack production build: **PASS**.
- Secret scan: **PASS across 624 repository files**.

The suites include RLS/RPC/security source-contract tests, assignment tests,
timezone tests, outbox timers, cache isolation and upgrade gates. Source-contract
tests are not a substitute for live database authorization tests.

## Dependencies and release boundaries

The Expo patch set was aligned to the SDK's official compatibility list. The
lockfile also contains pnpm deduplication of compatible resolutions; the web
dependency manifest did not change. No new vulnerability override was added.

The latest audit observed **5 transitive findings: 0 critical, 2 high and 3
moderate**, involving
Browserslist, decode-uri-component and two @xmldom/xmldom ranges. `image-size` was
not among the reported findings. Updating an age-policy exception was rejected
by the environment; no additional exception was applied. Runtime exposure has
not been demonstrated, but these findings are not declared harmless or resolved.

## Remaining release and external validation

1. Review the PR, all required validate/Vercel checks and new Codex feedback.
2. Decide the compatible dependency remediation for the reported audit findings
   without weakening supply-chain controls implicitly.
3. Perform physical Android/iPhone GPS/background/battery soak, real APNs/FCM
   delivery and store preparation separately.

Merge remains conditional on the required repository checks.
See [findings tracker](CODEX_REVIEW_FINDINGS.md) and
[mobile matrix](mobile/MOBILE_FINAL_TEST_MATRIX.md).
