# Mobile Design System

## Purpose

Veyro Mobile uses one task-focused visual language for Driver, Client and
Coordinator Light. The approved Veyro identity adds navy, warm white, the
`VEYRO` wordmark and `Smart Event Mobility` tagline without changing product
scope: no invented metrics, messaging, revenue or passenger data.
The existing DTOs, commands and role boundaries remain authoritative.

The implementation lives in `apps/mobile/src/theme` and
`apps/mobile/src/components`. It uses React Native StyleSheet and the existing
Ionicons library, without a new UI framework or native dependency.

## Color and surfaces

| Semantic purpose | Light     | Dark      |
| ---------------- | --------- | --------- |
| Brand Navy       | `#0A2342` | `#0A2342` |
| Deep Navy        | `#04162B` | `#04162B` |
| Brand foreground | `#F7F4EC` | `#F7F4EC` |
| Background       | `#F7F4EC` | `#04162B` |
| Surface          | `#FFFFFF` | `#0E2237` |
| Elevated surface | `#FCFBF7` | `#142B44` |
| Main text        | `#0C2238` | `#F7F4EC` |
| Secondary text   | `#40546A` | `#CBD5DF` |
| Muted text       | `#5E7082` | `#AEBCCB` |
| Primary          | `#0A2342` | `#599EEB` |
| Success          | `#147D50` | `#75D5A3` |
| Warning          | `#946000` | `#F3CD75` |
| Danger           | `#BD313B` | `#FFA3AA` |

Brand navy is used for light-theme commands and navigation; the dark theme uses
an accessible blue action token against Deep Navy. Statuses have
soft semantic backgrounds, with readable labels rather than color alone.
Light cards use minimal elevation; dark cards rely on surface contrast without
shadows. Do not nest operational cards inside other cards.

Map colors are explicit tokens. MapLibre and OpenFreeMap remain unchanged;
the current basemap stays light in both themes, while controls and sheets follow
the system theme. Routing and ETA continue to come from the existing server.

## Typography and spacing

System fonts are retained. `AppText` supports `largeTitle` (32/40), `title`
(26/34), `section` and `cardTitle` (18/26), `body` and `bodyStrong` (16/24),
`secondary` (14/21), `caption` (12/18), `button` (15/22) and `metric` (30/38).
Sizes are points, not viewport-dependent. Letter spacing is zero; font scaling
is not disabled. Long service labels and multiline notes wrap.

Spacing follows 4, 8, 12, 16, 20, 24, 32, 40 and 48 points. Radii are 8 for
small elements, 12 for controls, 16 for cards and 24 for modal sheets.
Screens constrain ordinary content to 720 points. Maps are full width;
selected-driver sheets constrain content to 600 points.

## Primitives

- `Screen`: scroll/keyboard container, safe areas, constrained content width.
  `TabScreenArea` lets the tab bar own the bottom inset without counting it twice.
- `AppHeader`: consistent title/subtitle and accessible back action on details.
- `AppCard`, `Section`, `InfoRow`, `IdentityCard`, `TripSummary`: hierarchy for
  service data, identity and concise labelled information.
- `AppButton`: primary, secondary, tertiary and destructive variants; busy state,
  spinner, label and duplicate-tap suppression while loading.
- `IconButton`: labelled 48-point control for map and compact navigation tools.
- `AppInput`: persistent label, visible control boundary, multiline notes.
- `AppSelect`: accessible trigger, scrollable bottom modal, left-aligned options,
  selected state, backdrop/cancel/Android-back dismissal.
- `AppStepper`: labelled increment/decrement actions, minimum 48-point targets.
- `LoadingState`, `Skeleton`, `EmptyState`, `ErrorState`: readable content and
  retry affordance. Skeletons are decorative, static and hidden from accessibility.
- `OfflineBanner`: in-flow status region, so it cannot cover a primary action.

Buttons are at least 52 points high and can grow for wrapped text. Existing
native confirmation dialogs are retained for destructive/critical commands.
No new vibration or animation dependency was added. Motion timing tokens are
prepared, but current sheets and map recenter operations do not animate, so
they do not ignore Reduced Motion.

## Status semantics

`getStatusTone` is the single mapping for transfer/incident/activity badges:

| Tone        | Examples                                                     |
| ----------- | ------------------------------------------------------------ |
| Neutral     | requested, pending, cancelled, dismissed, offline, off shift |
| Information | assigning, assigned, confirmed, en route, passenger onboard  |
| Positive    | driver arrived/ready, completed, resolved, active, fresh     |
| Warning     | attention required, open incident, under review, stale       |
| Danger      | rejected, incident activity                                  |

Labels come from EN/ES dictionaries, never raw enums. Activity and location
freshness are separately labelled to avoid two indistinguishable Offline badges.

## Role hierarchy

Driver: compact shift/tracking/connectivity, current service, next service,
incident, then operational detail/end shift. The detail exposes existing allowed
lifecycle commands before long information sections. Home links to that detail;
direct lifecycle commands on Home are not implemented in this iteration.

Client: request action, current trip, next trip, concise summary. Detail separates
trip/live status/flight/notes/timeline. Request groups trip, passengers, time,
optional flight and notes without changing validation or encrypted drafts.

Coordinator: problems first, compact metrics, full-screen Live Map and a
bounded selected-driver sheet. Transfers remain scannable lists, not desktop
tables. Notes, incidents and quick actions retain existing permissions.

## Accessibility and performance

Tests verify contrast of normal/semantic text and primary buttons (at least
4.5:1), theme resolution, status mapping, labels, busy/disabled controls, back
navigation, selection and multiline notes. Android visual review includes
343-point and 800-point viewports and 130% font scaling.

TalkBack/VoiceOver traversal, large accessibility sizes, a conventional docked
soft keyboard and physical touch ergonomics still require device QA. The Expo
development Tools bubble is not production UI and may overlap map controls in
development screenshots.

No blur layers, new polling, new Realtime channels, business hooks or provider
changes were introduced. Existing query lifetimes and paginated lists remain.
See [UI/UX QA](MOBILE_UI_UX.md) for actual evidence and release blockers.

## Native brand assets

The final Expo icon, adaptive foreground and splash mark are derived from the
approved vectors in `assets/brand/master`. iOS uses an opaque Veyro Navy icon
with the warm-white symbol. Android uses the same identity with additional
transparent adaptive-icon padding for launcher masks. The splash renders only
the warm-white symbol over the configured Deep Navy background. Runtime auth and
bootstrap lockups use the optimized navy/off-white derivatives in
`apps/mobile/assets/brand`.
