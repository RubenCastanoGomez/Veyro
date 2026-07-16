# ROADMAP

## Phase 1

- Project initialization.
- Supabase schema.
- Auth.
- Roles.
- Protected routes.
- Empty dashboards.

## Phase 2

- Events.
- Locations.
- Vehicles.
- Drivers.
- Shifts.

Status: implemented as the first operational coordinator workflow.

## Phase 3

- Transfer requests.
- Transfer status lifecycle.
- Transfer history.

Status: implemented as the first client request flow.

## Phase 4

- Driver interface.
- Assignment confirmation.
- Location sharing.
- Driver service actions.

Status: implemented as the first driver operations flow, including manual assignment, driver confirmation, service status actions, and browser-based location sharing.

Current-location storage is optimized to one upserted row per driver and event.
Historical routes remain intentionally deferred to a separate retention-managed
model.

Client live transfer status is also implemented: an aggregate 50-metre nearby
availability count, assigned-driver road ETA, and an idempotent driver-arrival
notification. Exact locations of unassigned drivers remain private.

## Phase 5

- Assignment engine.
- Reassignment.
- Chained transfer logic.
- Assignment tests.

Status: MVP automatic assignment complete. Transfer creation now evaluates active event membership, shifts, current location freshness, incidents, vehicle capacity, active and future services, airport/standard buffers, and traffic-aware road ETA. Decisions are persisted and claimed atomically; coordination can manually assign or reject unresolved requests with client notification.

## Phase 6

- Coordinator operations panel.
- Alerts and exceptions.
- Manual assignment.
- Live map.

Status: MVP complete with operational alerts, dashboard alert summary, manual assignment, and a visual live map backed by driver location data.

## Phase 7

- Metrics.
- Demo seed data.
- UX refinement.
- Documentation hardening.

Status: MVP hardening implemented with coordinator metrics, metrics tests, Supabase demo seed, driver incident reporting, coordinator incident resolution, basic Supabase Realtime refresh, QA checklist, and deployment documentation.

## Commercial Presentation Block

- Rebranding to Veyro.
- Public landing page.
- Visual design system refresh.
- Light and dark themes.
- Coordinator dashboard redesign.
- Interactive tile-based live map.
- Branding, design, landing and live map documentation.

Status: implemented and verified with tests, TypeScript, ESLint, and production build.

## Operational UX Corrections

- Premium landing navigation and sections.
- Collapsible role sidebar and mobile drawer.
- Wider live map with floating panels.
- Dashboard metrics as actionable links.
- Locations, vehicles, and drivers reorganized around existing resources first.
- Detail routes for drivers, locations, and vehicles.
- First `/coordinator/operations` board.
- Driver `/driver/transfers` page.
- Standby modes, transfer luggage, capacity review, and flight context.
- Assignment engine capacity and flight-margin updates.

Status: implemented in this correction phase; final verification is tracked in the closing report.

## Internationalization And Map/Shift Fixes

- English and Spanish dictionaries.
- Language selector in public, login and authenticated shells.
- Public pages split into `/about`, `/how-it-works`, and `/contact`.
- Sticky public navbar with mobile drawer.
- Coordinator sidebar collapsed-state alignment fixes.
- Operations restricted to active, pending and attention.
- Live Map controls repositioned, zoom fixed, drag selection prevented.
- Driver detail and locations maps added.
- Driver shift flow corrected with persistent duration, standby selection and protected end shift.

Status: implemented in this phase; production verification must pass before release.

## Event Context For Pilot

- Event memberships now carry active/disabled/revoked status.
- Login resolves zero, one, and multiple event access.
- `/select-event` provides the event context gate.
- Authenticated operations use the selected event and event-specific role.
- The role shell exposes a compact event switcher for users with multiple active events.
- Coordinator `Events` is removed from the operational sidebar.
- Normal coordinators cannot create events from the operational panel.

Status: implemented as the first structural step toward a real pilot. Organization admin and platform admin remain future phases.

## Auth, Registration, And Invitations

- Public registration creates a base account without operational access.
- Email verification and password recovery use Supabase Auth callbacks.
- Coordinators invite drivers by email instead of pasting Supabase UIDs.
- Driver invitations create event memberships and driver rows only after token acceptance.
- Client event access uses revocable join links scoped to the active event.
- Invitation and join tokens are stored as SHA-256 hashes.
- `/auth/callback` supports Supabase `code` and `token_hash` callbacks.
- Invitation resend/revoke rotates token hashes and keeps one pending valid invitation.
- Email delivery is adapter-based, with `none` for local copyable links, `gmail` for low-volume pilot SMTP, and `resend` for transactional mail.

Status: implemented and hardened as the second structural pilot step. Production email domain setup, invitation analytics, organization admin UI, and full member management remain future phases.

## Location Geocoding

- Coordinator location creation now uses address search instead of manual latitude/longitude entry.
- Geocoding is isolated behind a server-side provider abstraction.
- The current implementation supports free Photon development geocoding, self-hosted Nominatim, paid Google Geocoding API for pilot/production, normalized address metadata, reverse geocoding hints, duplicate warnings, and marker adjustment.
- Existing legacy locations remain compatible.

Status: implemented as the next pilot-readiness step for operational setup. Route optimization, ETA providers, mobile navigation, and CarPlay remain future phases.
