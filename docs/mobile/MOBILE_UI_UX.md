# Mobile UI/UX Implementation and QA

## Execution status

Date: 31 August 2026. Base: `637d2c4`; branch: `feature/mobile-premium-ui`.
Host: macOS, Node 22.16.0, pnpm 11.9.0. Android API 36 emulator, existing
`com.veyro.app.dev` Development Build, Metro and local Next BFF. The resumed run
installed the successful local Android build using Expo 57.0.18 / React Native
0.86.3 (Gradle: 564 tasks, successful in 2m 43s) and launched it through Metro.

**Status: UI/UX premium baseline implemented; local visual and regression QA complete.**
Publication requires protected PR checks. This is not a production-ready or
physical-device certification.

## Scope and audit findings

The previous UI used undifferentiated headings, broad text-only map controls,
repeated inline status colors and a separate incident selector implementation.
The update consolidates tokens, typography, states, buttons, forms, selectors,
safe areas, headers and role tabs. Driver service information is prioritized;
Client forms are grouped; Coordinator surfaces problems and keeps the map large.

Screenshot iteration corrected long location option alignment, duplicate notes
headings, duplicate bottom safe-area padding and indistinguishable activity/
freshness badges. Map header padding was corrected after the first capture.

No database/schema, RLS, auth, BFF, DTO, business hook, transfer state machine,
tracking policy or map/routing provider was changed. No new native library was
added. Official Expo SDK patch alignment updated only the mobile importer and
its dependency graph; the Development Build was regenerated for that runtime.

## Actual Android evidence

Captures are local temporary QA artifacts (`/tmp/veyro-ui-*.png`), not committed
customer data or permanent repository assets. A capture is not a proof of a
successful server mutation. Demo accounts already present were used; no transfer,
incident or shift fixture was created or left behind in this run.

| Area              | Actually exercised                                                                        | Result / boundary                                                                                                 |
| ----------------- | ----------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Auth              | Login, recovery screen, logout; Coordinator, Client, Driver and multi-event demo accounts | Passed navigation; recovery email/reset not submitted                                                             |
| Event context     | Multi-event selector, event selection to Coordinator                                      | Passed; light/dark captures                                                                                       |
| Driver Home       | Real off-shift state, no current/next service, active incident, vehicle                   | Passed light/dark and narrow viewport; active-service hierarchy additionally covered by mocked screen tests       |
| Driver transfers  | Existing history, detail, passenger/luggage/flight information, map entry                 | Passed read-only navigation                                                                                       |
| Driver map        | MapLibre tiles/markers, fit control, external-navigation chooser                          | Passed render/controls light/dark; historical transfer route/ETA unavailable, active route not validated          |
| Driver incidents  | Existing list; new form; type selector; description editing without submission            | Passed visual/input review; submission intentionally not repeated in this visual phase                            |
| Driver Profile    | Identity, notifications entry, logout                                                     | Passed read-only/profile flow; real push not requested                                                            |
| Client Home       | Existing current and next transfer, detail access                                         | Passed light/dark; no-transfer account not exercised                                                              |
| Client detail     | Public status, nearby aggregate, notes editor, timeline                                   | Passed visual/read-only; note save/cancel intentionally not repeated                                              |
| Client Request    | Event location modal, long options, scroll, passenger/luggage, optional flight controls   | Passed form inspection; request submission intentionally not repeated                                             |
| Coordinator       | Overview, lists, transfer detail, incidents, More/profile                                 | Passed read-only navigation and principal light/dark screenshots                                                  |
| Coordinator map   | Event/driver markers, selected-driver sheet, Driver detail navigation                     | Passed render/selection; existing Driver 9 route drawn with server ETA of 3 minutes, light/dark                   |
| Responsive        | Phone 411 x 914dp; narrow 343 x 762dp; tablet 800 x 1067dp                                | No horizontal clipping observed on sampled Home/Profile/Overview/map screens; not every screen at every size      |
| Font scaling      | Coordinator Overview at 130%                                                              | Labels wrapped, controls remained usable; larger sizes pending                                                    |
| Keyboard          | Incident textarea with emulator IME and hardware typing                                   | CTA remained visible; IME appeared as floating toolbar, not a conventional docked keyboard                        |
| Offline/reconnect | Airplane-mode simulation and restoration                                                  | Offline authorization screen/banner visible, then Coordinator restored; not a complete outbox/cache mutation test |

Role captures used English demo profiles. The resumed run also inspected native
Spanish login, invalid-credentials feedback and recovery using Android's local
per-app language setting, without editing a remote profile. Shared dictionaries
and screen regression tests cover both languages. A full Spanish native role
pass remains part of physical QA.
System theme, viewport, font scale, keyboard preference and connectivity were
restored after testing. No iOS native execution is claimed.

## Functional regression boundary

Existing automated business/security suites pass, and authenticated read-only
Android navigation was exercised. Per the continuation scope, this is **not** a
repeat of the earlier full cross-role operational acceptance test. No remote
request, note save, cancellation, shift, assignment, rejection, transition or
incident was performed merely for screenshots. These mutations are covered by
the existing functional suites and earlier product acceptance, not claimed as
new native executions in this visual phase.

Home shows the next allowed action and opens service detail. Critical lifecycle
commands deliberately remain in the existing detail surface, with their original
handlers and completion confirmation. Moving them to Home is explicitly out of
scope, not an outstanding feature requirement.

After local file recovery, the patched native client was launched again through
Metro. The existing Client session restored and loaded Home after a retry once
the local BFF started. Client Request, location selection, optional flight fields,
detail and logout were exercised without submitting changes. Driver demo login,
Home, history/detail, map, incident form/type selector and logout passed. The
multi-event account logged in and opened Coordinator Overview, Live Map, selected
driver/detail, transfers and incidents. No password reset or authorization bypass
was needed; the earlier interrupted credential attempt did not reproduce.

The final Coordinator sheet used Driver 13 with no current transfer: activity
and location freshness remained distinct and no false route error appeared.
The earlier 3-minute Driver 9 ETA in the table is earlier evidence, not a new
measurement. The Driver history map returned a controlled unavailable route for
a completed transfer; it is not claimed as a new active-service route success.
Phone, narrow and tablet Overview captures were repeated after loading completed.

Eight added EN/ES Driver screen tests pass: active-service Home navigation stays
read-only, detail retains authorized commands and notes/flight/map information,
pending commands cannot be duplicated, and completion still requires the existing
confirmation. Commands and network are mocked; no remote operation was performed.

## Technical checks

These are fresh results from the final continuation after iCloud recovery,
including the eight additional Driver screen regressions.

| Command / check                  | Result                                                                                |
| -------------------------------- | ------------------------------------------------------------------------------------- |
| `pnpm install --frozen-lockfile` | Passed against the updated committed-intent lockfile; no new resolution               |
| `pnpm typecheck`                 | Passed: web, five shared packages, mobile                                             |
| `pnpm test`                      | Passed: Vitest 43 files / 266 tests; Jest 36 suites / 147 tests, zero snapshots       |
| `pnpm lint`                      | Passed, zero warnings                                                                 |
| `pnpm exec prettier --check .`   | Passed: all matched files use Prettier code style                                     |
| `pnpm mobile:doctor`             | Passed: 20/20                                                                         |
| Expo public config               | Passed; Veyro Dev, existing owner/slug and development identifiers unchanged          |
| `pnpm mobile:export`             | Passed Android and iOS; Metro resolved workspace packages                             |
| `pnpm exec next build --webpack` | Passed: Next 16.2.12, compile 12.4s, TypeScript 8.4s, 22 static pages                 |
| Secret scan / final diff review  | Passed for 609 tracked/unignored repository files; scoped staged review before commit |
| `pnpm audit --json`              | Passed, exit 0: zero vulnerabilities at every severity, 1202 dependencies             |

## Dependency alignment and environment

Expo 57.0.18 / React Native 0.86.3 and associated SDK 57 patches are installed.
The initial `@expo/env@~2.4.3` resolution failure was stale pnpm metadata. Scoped
official cache invalidation followed by `expo install --fix --pnpm` succeeded.
No override, check exclusion or web dependency update was introduced. Expo Doctor
passes 20/20 and both platform exports resolve the workspace. The prior
`image-size` advisories no longer appear in the final audit; no forced cross-major
transitive replacement was used.

An initial branding scan traversed ignored generated CocoaPods headers and failed
on a broken ExpoSQLite symlink. The test now enumerates tracked and unignored
new files with `git ls-files`, retaining authored-source coverage without scanning
generated native dependencies. No assertion, timeout or security check was
disabled. The subsequent complete run passed all 266 Vitest and 147 Jest tests.

During the continuation, macOS evicted dependency files and Git packs to iCloud
(`compressed,dataless`). Reads temporarily returned empty data or blocked; Git
reported a pack as too short during hydration. Read-only download requests were
issued, with no reset, deletion or reconstruction of `.git`. After the user
selected Keep Downloaded, `git fsck --connectivity-only` passed (only ordinary
dangling objects), and frozen installation plus all affected checks completed.
Keep the working checkout downloaded locally; do not optimize away dependencies.

`pnpm install --frozen-lockfile --force` was attempted to restore the exact
dependency graph, not to resolve newer versions. It copied the packages but
stalled at local executable linking. Concurrent hydration also produced transient
YAML/Jest module-loading errors before any new test could execute. These are
recorded as environment failures, not silently counted as passes. The final
ordinary frozen installation succeeded in 10.2 seconds without resolving newer
versions. Lockfile review confirms only the mobile importer changed; workspace
settings, overrides and the web dependency importer are unchanged.

### Publication gate

Stage only UI, translations, tests, documentation and the SDK patch alignment.
Review the staged diff and repeat secret scanning. Publish the current branch,
wait for validate/Vercel and squash merge only once every acceptance gate passes.
Build-generated files, native directories, local databases, credentials and QA
screenshots are excluded. EN/ES dictionaries have matching sets of 519 mobile keys.

## Pending acceptance

- Review on real Android with TalkBack, conventional keyboard, touch gestures,
  screen-off/background tracking and battery soak.
- Native iOS safe areas/keyboard/VoiceOver and real APNs/FCM delivery remain external.
- GitHub validate and Vercel must pass before squash merge. Never bypass branch
  protection, unresolved review threads or linear-history requirements.

See [Design system](MOBILE_DESIGN_SYSTEM.md) for implementation conventions and
[Final functional matrix](MOBILE_FINAL_TEST_MATRIX.md) for the wider product QA.
