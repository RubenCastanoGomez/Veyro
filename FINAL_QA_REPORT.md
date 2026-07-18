# Veyro Final MVP Regression QA Report

## Execution metadata

| Field               | Value                                                                     |
| ------------------- | ------------------------------------------------------------------------- |
| Date                | 2026-07-17 to 2026-07-18                                                  |
| Branch              | `main`                                                                    |
| Initial commit      | `f70e814` (`docs: finalize MVP feature overview and test plan`)           |
| Environment         | Local Next.js development server with the connected demo Supabase project |
| Node                | `v22.16.0`                                                                |
| pnpm                | `11.9.0`                                                                  |
| Browser coverage    | In-app Chromium automation plus server and database evidence              |
| Autonomous coverage | Approximately 82% of the final plan                                       |

No physical-device result is inferred from browser emulation. The original
`FINAL_TEST_PLAN.md` remains the manual QA template; this report records the
evidence collected during this autonomous regression.

## Status summary

- Regression executed: **Passed with external and physical follow-ups**.
- MVP technical validation: **Passed**.
- Ready for final physical QA: **Yes**.
- Production readiness: **Not asserted**.
- Critical open defects: **None found**.
- External issue: reverse geocoding returned a controlled `503` twice when the
  public provider timed out. Address search, selection and marker adjustment
  remained functional.

## Technical validation

### Initial baseline

| Check              | Status | Evidence                                          |
| ------------------ | ------ | ------------------------------------------------- |
| Dependency install | Passed | Frozen lockfile remained unchanged                |
| Vitest             | Passed | 33 files, 173 tests                               |
| TypeScript         | Passed | `tsc --noEmit`, exit 0                            |
| ESLint             | Passed | Zero warnings                                     |
| Prettier           | Passed | All checked files formatted                       |
| Next Webpack build | Passed | Next 16.2.9 production build completed; 18 routes |

### Final rerun

| Check              | Status | Result                                                            |
| ------------------ | ------ | ----------------------------------------------------------------- |
| Vitest             | Passed | 34 files, 176 tests; 775 ms                                       |
| TypeScript         | Passed | `tsc --noEmit`, exit 0                                            |
| ESLint             | Passed | Exit 0 with zero warnings                                         |
| Prettier           | Passed | All matched files use Prettier code style                         |
| Next Webpack build | Passed | Compiled in 2.9 s; TypeScript in 3.1 s; 18 static pages generated |

## Functional coverage

| Area                        | Status                                       | Evidence and scope                                                                                                                     |
| --------------------------- | -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Auth                        | Passed                                       | Coordinator, driver and client demo login; invalid credentials; logout; safe invalid invite/join states                                |
| Protected routes            | Passed                                       | Anonymous and wrong-role redirects verified; role tests pass                                                                           |
| Event context               | Passed                                       | Multi-event selector, single-event direct access, no-event state and event switch verified                                             |
| Coordinator UI              | Passed                                       | Dashboard and operational routes loaded; no redundant Events navigation item                                                           |
| Driver UI                   | Passed                                       | Dashboard, active transfer and airport data rendered; shift start worked; active-transfer end-shift protection worked                  |
| Client UI                   | Passed                                       | Own dashboard/detail rendered nearby aggregate, assigned-driver ETA, arrival time and flight context                                   |
| Driver management           | Passed                                       | Invitations, membership isolation and validation covered by tests, seeded data and a real invitation email                             |
| Client registration         | Passed                                       | Valid join link and safe invalid token verified; ownership/isolation tests pass                                                        |
| Locations/geocoding         | Passed with external follow-up               | Photon autocomplete, normalized selection, automatic coordinates, map centering and marker drag verified                               |
| Reverse geocoding           | Pending external validation                  | App returned controlled `503` after public-provider connect timeout; direct provider request later returned 200                        |
| Maps UX                     | Passed for automatable checks                | Wheel changed map zoom while document `scrollY` remained unchanged; buttons, map drag and marker drag remained available               |
| Vehicles                    | Passed                                       | Coordinator vehicle route and capacity model loaded; validation and assignment capacity tests pass                                     |
| Standard/airport transfers  | Passed                                       | Both models, flight data, buffers and state transitions covered by browser fixtures and tests                                          |
| Assignment Engine           | Passed                                       | Full scenario suite passed; explanation metadata present on all 35 demo transfers                                                      |
| TomTom routing              | Passed                                       | Real server-side route returned road distance, traffic-aware duration and ETA without exposing the key                                 |
| Haversine fallback          | Passed                                       | Provider failure and no-fallback paths covered by deterministic routing tests                                                          |
| Driver current locations    | Passed                                       | Remote table has 14 rows and zero duplicate `event_id + driver_id` pairs; upsert/realtime/RLS tests pass                               |
| Live Map                    | Passed                                       | 13 drivers on map, Realtime active, one selected route only, deselection removed route, no duplicate marker path observed              |
| Transfer rejection          | Passed                                       | Attention-only action and required-reason modal verified; remote rejected record and real branded rejection email found                |
| Client live status          | Passed                                       | Aggregate count, ETA and ready state rendered without exposing unassigned driver locations                                             |
| Driver arrival notification | Passed internally; pending external delivery | Two arrived transfers exist and idempotency/email behavior passes mocked tests; no real ready email was found in the connected mailbox |
| Email/notifications         | Passed with one external follow-up           | SMTP verification passed; real invitation, client access, confirmation and rejection messages found with Veyro branding                |
| Security/RLS                | Passed                                       | `transfers` and `driver_locations` have RLS enabled; cross-role/event/client tests pass; server-only provider secrets remain untracked |
| Responsive emulation        | Passed                                       | 390, 430, 768, 1024, 1280, 1440 and 1920 px: no document horizontal overflow and Live Map present                                      |

## Assignment Engine scenarios

| Scenario                               | Status | Evidence                                                      |
| -------------------------------------- | ------ | ------------------------------------------------------------- |
| Closest viable free driver wins        | Passed | Integration/demo tests                                        |
| Nearby driver lacks capacity           | Passed | Candidate rejected; compatible vehicle wins                   |
| Stale current location                 | Passed | Rejected or penalized according to configured threshold       |
| Active transfer remains viable         | Passed | Drop-off, post-service buffer and travel to pickup considered |
| Active transfer is not viable          | Passed | Candidate rejected for late pickup                            |
| Compatible next transfer               | Passed | Candidate remains eligible                                    |
| Conflicting next transfer              | Passed | Candidate rejected for schedule conflict                      |
| Airport service                        | Passed | Larger airport buffer and flight data preserved               |
| No viable driver                       | Passed | `needs_attention` with rejected-candidate reasons             |
| Missing pickup/drop-off coordinates    | Passed | No routing call; controlled attention reason                  |
| Manual assignment                      | Passed | Not overwritten                                               |
| Completed/cancelled/rejected transfer  | Passed | Terminal state not reassigned                                 |
| Cross-event candidate                  | Passed | Driver, vehicle and future schedule isolated by event         |
| TomTom real route                      | Passed | Manual server-side verification command                       |
| TomTom failure with Haversine fallback | Passed | Mocked provider tests                                         |
| Routing unavailable without fallback   | Passed | Controlled attention state                                    |

## External service evidence

### TomTom

`pnpm routing:verify` completed without printing the API key:

- Provider: `tomtom`
- Road distance: approximately 17.6 km
- Traffic-aware duration: approximately 26 minutes
- Free-flow duration: approximately 24 minutes
- Reported traffic delay: 0 minutes at execution time

### Supabase

Read-only checks against the connected demo project returned:

- 14 current driver-location rows.
- 0 duplicate driver/event location pairs.
- RLS enabled on `driver_locations` and `transfers`.
- 35 transfers with assignment metadata.
- 1 rejected transfer.
- 2 transfers in driver-arrived state.
- Demo seed completed twice without creating duplicate fixtures.

The ready-notification timestamp was not present on the seeded arrived rows;
the notification path is therefore validated by tests, while real delivery is
left as pending external validation.

### Email

- Gmail SMTP configuration verification: Passed.
- Real messages found: driver invitation, client access, Supabase Auth
  confirmation branded as Veyro, and transfer rejection.
- Rejection email contained a client-safe reason and coordination guidance.
- No visible `Supabase Auth` or `mail.app.supabase.io` branding was found in the
  inspected messages.
- A real driver-ready email was not found and remains pending external
  validation.

## Browser and responsive evidence

- Live Map showed 13 active/on-map drivers, 2 missing-location drivers and 18
  transfers with Realtime active.
- Selecting a driver produced two route polylines with 633 points each; the
  highlighted action route used a narrower blue stroke. Deselecting the same
  driver removed both polylines.
- A wheel event over the map changed marker screen coordinates while document
  `scrollY` remained exactly `420`, demonstrating map-local gesture capture.
- Seven emulated widths produced matching body/document widths and no
  horizontal overflow.
- Physical trackpad, Magic Mouse, pinch and touch feel are not inferred from
  these checks.

## Bugs found and corrections

### Corrected: sidebar hydration mismatch

- Symptom: development hydration warning when a persisted collapsed-sidebar
  preference differed from the server render.
- Cause: the first client render read `localStorage` in a lazy state initializer.
- Fix: sidebar preference now uses `useSyncExternalStore` with a stable server
  snapshot and an explicit same-tab preference event.
- Regression coverage: sidebar source test plus browser overlay recheck.

### Corrected: untranslated legacy assignment reason

- Symptom: transfer detail logged a missing translation and rendered an empty
  failure reason for a legacy prose value.
- Cause: free-form database text was interpolated directly into an i18n key.
- Fix: known machine reasons are allow-listed, the legacy sentence maps to
  `no_drivers_available`, and unknown prose falls back to
  `no_compatible_candidate`.
- Browser recheck: detail now renders `Ultimo fallo: no hay drivers disponibles`
  (localized UI includes the expected accent).

## Open findings and risks

| Finding                                                         | Status                       | Impact                                                                            |
| --------------------------------------------------------------- | ---------------------------- | --------------------------------------------------------------------------------- |
| Public Photon reverse request timed out through the app twice   | Pending external validation  | Safe `503`; form state remains intact, but availability is not guaranteed         |
| Coordinator alerts route took about 13 seconds in development   | Passed with performance risk | Functionally loaded; query/performance profiling is recommended before production |
| Live Map driver labels use abbreviated identifiers in demo data | Passed with UX risk          | Operational map works, but human-readable names would improve dispatch usability  |
| Real driver-ready email not found                               | Pending external validation  | Internal state/tests pass; one real mailbox delivery must be exercised            |

## Pending physical validation

Rubén must complete these checks on real hardware before declaring device QA
complete:

1. Trackpad, Magic Mouse and browser pinch feel on the maps.
2. iPhone interaction, keyboard, viewport, map pan/pinch and marker drag.
3. Android interaction, geolocation permission and map gestures.
4. Tablet layout and touch interaction.
5. Real GPS accuracy and repeated current-location upserts while moving.
6. Background location behavior under mobile browser/OS restrictions.
7. Access through local Wi-Fi from another physical device.
8. Real delivery and spam placement in external mailboxes, especially the
   driver-ready notification.
9. Subjective visual readability and operational ergonomics on each device.

## Conclusion

The MVP is technically valid and ready for final physical QA. Automated,
server-side, remote read-only and browser evidence covers approximately 82% of
the final plan. No critical application defect remains known. The unresolved
items are provider availability, one real notification delivery, device-only
input behavior and subjective visual review; they are not silently marked as
passed.
