# Veyro MVP

Veyro is an MVP for managing event transfers, shuttles, drivers, vehicles, realtime tracking, and automatic assignment.

## Stack

- Next.js App Router
- TypeScript
- Supabase Auth, PostgreSQL, RLS, and Realtime
- Tailwind CSS
- Zod
- React Hook Form
- Vitest

## Setup

This project currently targets:

- Node.js 24+
- pnpm 11+

1. Install dependencies:

```bash
pnpm install
```

2. Create local environment variables:

```bash
cp .env.example .env.local
```

3. Fill in Supabase values:

```bash
NEXT_PUBLIC_APP_URL=
NEXT_PUBLIC_MAP_TILE_PROVIDER=open
NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
APP_BASE_URL=
GEOCODING_PROVIDER=photon
GEOCODING_API_KEY=
GEOCODING_NOMINATIM_URL=
GEOCODING_USER_AGENT=Veyro/0.1
GEOCODING_CONTACT_EMAIL=
EMAIL_PROVIDER=none
EMAIL_FROM=
EMAIL_FROM_NAME=Veyro
EMAIL_FROM_ADDRESS=
EMAIL_REPLY_TO=
GMAIL_SMTP_USER=
GMAIL_SMTP_APP_PASSWORD=
RESEND_API_KEY=
```

4. Apply migrations with the Supabase CLI or through the Supabase SQL editor:

```bash
supabase db push
```

5. Start the app:

```bash
pnpm dev
```

## Commands

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm routing:verify
```

## Deployment And QA

- [BRANDING.md](./BRANDING.md) documents the Veyro identity and root-folder rename instructions.
- [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md) documents UI tokens, themes, and reusable components.
- [UI_AUDIT.md](./UI_AUDIT.md) captures the visual audit and risks addressed in the redesign.
- [LIQUID_GLASS_GUIDELINES.md](./LIQUID_GLASS_GUIDELINES.md) defines where translucent materials should and should not be used.
- [RESPONSIVE_GUIDELINES.md](./RESPONSIVE_GUIDELINES.md) documents viewport and layout rules.
- [ACCESSIBILITY.md](./ACCESSIBILITY.md) documents accessibility requirements and current limits.
- [LANDING_PAGE.md](./LANDING_PAGE.md) documents the public landing page.
- [LIVE_MAP.md](./LIVE_MAP.md) documents the map provider, layers, privacy, and cost controls.
- [GEOCODING.md](./GEOCODING.md) documents address search, reverse geocoding, provider configuration, and key safety.
- [LOCATION_MANAGEMENT.md](./LOCATION_MANAGEMENT.md) documents creating/editing event locations by address and marker adjustment.
- [MAP_UX_FIXES.md](./MAP_UX_FIXES.md) documents the current Live Map control and drag fixes.
- [UI_REDESIGN_SUMMARY.md](./UI_REDESIGN_SUMMARY.md) summarizes the visual redesign.
- [UX_CORRECTIONS.md](./UX_CORRECTIONS.md) documents this functional UX correction phase.
- [STANDBY_MODEL.md](./STANDBY_MODEL.md) documents standby modes.
- [DRIVER_SHIFT_FLOW.md](./DRIVER_SHIFT_FLOW.md) documents start shift, standby, duration, and end shift behavior.
- [INTERNATIONALIZATION.md](./INTERNATIONALIZATION.md) documents English/Spanish localization.
- [PUBLIC_ROUTES.md](./PUBLIC_ROUTES.md) documents the independent public website routes.
- [AUTHENTICATION.md](./AUTHENTICATION.md) documents Supabase Auth, callbacks, registration, and password recovery.
- [REGISTRATION_FLOW.md](./REGISTRATION_FLOW.md) documents register, invite, and join flows.
- [INVITATION_SYSTEM.md](./INVITATION_SYSTEM.md) documents driver invitations and client access links.
- [EMAIL_DELIVERY.md](./EMAIL_DELIVERY.md) documents email provider configuration and no-provider behavior.
- [SUPABASE_AUTH_EMAIL_SETUP.md](./SUPABASE_AUTH_EMAIL_SETUP.md) documents Veyro branding for Supabase Auth emails.
- [ACCOUNT_ACTIVATION.md](./ACCOUNT_ACTIVATION.md) documents account and event access activation.
- [AUTH_SECURITY.md](./AUTH_SECURITY.md) documents token handling, open redirect protection, and remaining production hardening.
- [TESTING.md](./TESTING.md) documents deterministic assignment scenarios and the real TomTom smoke test.
- [TRANSFER_CAPACITY.md](./TRANSFER_CAPACITY.md) documents luggage and capacity review rules.
- [FLIGHT_TRANSFER_MODEL.md](./FLIGHT_TRANSFER_MODEL.md) documents airport/flight transfer fields.
- [OPERATIONS_OVERVIEW.md](./OPERATIONS_OVERVIEW.md) documents the first coordinator operations board.
- [DEPLOYMENT.md](./DEPLOYMENT.md) contains Supabase and Vercel deployment steps.
- [MVP_CHECKLIST.md](./MVP_CHECKLIST.md) contains the operational smoke test and current MVP limits.

## Demo Roles

The demo seed creates users in Supabase Auth and rows in `profiles` / `event_memberships` matching one of:

- `client`
- `driver`
- `coordinator`

## Current Phase

Phase 2 baseline is implemented:

- Coordinator can create events.
- Coordinator can create locations, vehicles, and drivers.
- Coordinator can assign vehicles and standby locations to drivers.
- Driver dashboard can start shift, mark standby, and end shift.

Auth and invitation baseline is implemented:

- Public registration creates an account but does not grant event access.
- Coordinators invite drivers by email from the active event; drivers create their own password.
- Driver invitations and client join links store only token hashes.
- `/invite/[token]` and `/join/[token]` activate event memberships after server-side validation.
- Email delivery is adapter-based. With `EMAIL_PROVIDER=none`, Veyro creates the invitation and returns a copyable link instead of pretending that email was sent. With `EMAIL_PROVIDER=gmail`, Veyro sends operational email through Gmail SMTP using a Google app password.
- `/auth/callback` supports Supabase `code` and `token_hash` email callbacks and blocks open redirects.
- Invitation resend and revoke rotate token hashes.

Phase 3 baseline is implemented:

- Client can request immediate or scheduled transfers.
- Client can inspect active transfers and history.
- Transfer creation and cancellation are logged in `transfer_events`.
- Coordinator can supervise event transfers.
- Coordinator can reject a `needs_attention` transfer with a client-facing reason. The client sees the final state immediately, and Veyro attempts delivery through the configured transactional email provider.
- Client transfer pages show a safe aggregate count of compatible drivers within the configured nearby radius and a server-calculated ETA for the assigned driver. Driver locations and routing credentials remain private.

Manual operations bridge is implemented:

- Coordinator can manually assign a driver and vehicle from transfer details.
- Driver dashboard shows current and upcoming assigned services.
- Driver can confirm, go en route, mark arrival, mark passenger on board, and complete.
- Marking arrival records the pickup timestamp once, updates the client in Realtime, and sends one Veyro email when delivery is configured.
- Driver can share browser location while on duty.
- Coordinator can see driver location freshness and latest coordinates.

Apply this additional migration in Supabase before testing driver status actions:

```txt
supabase/migrations/20260629153000_driver_transfer_lifecycle.sql
```

Automatic assignment engine is implemented:

- `src/lib/assignment-engine`
- A new client transfer is evaluated immediately; it becomes `assigned` or `needs_attention`.
- Coordinator can rerun automatic assignment or use the existing manual override.
- Rejected transfers are terminal and excluded from automatic/manual assignment and active driver surfaces.
- Active event membership, shift, incidents, vehicle capacity, current location, previous service and next service are validated.
- TomTom routing uses the road network and traffic-aware travel times, persisting ETA, distance, traffic delay, score components and explanation metadata. Haversine remains an explicit offline fallback only.
- The final driver/vehicle claim is atomic and protected against concurrent double booking.

See [ASSIGNMENT_ENGINE.md](./ASSIGNMENT_ENGINE.md).

Initial coordinator alerts are implemented:

- Coordinator dashboard shows real alert state.
- `/coordinator/alerts` lists transfers needing attention, urgent/VIP risks, stale driver locations, drivers without vehicles, non-operational vehicles, open incidents, and demand above eligible resources.
- Alerts are read-only in this iteration and link to the relevant coordinator screen for action.

Live map MVP is implemented:

- `/coordinator/live-map` shows a real tile-based interactive map with drivers, event locations, status filters, search, map type selector, active route overlay, ETA, distance, vehicle, and active transfers.
- The provider abstraction currently uses open web tiles. Google Maps can be added later behind the provider boundary.
- Filters and driver lists are hidden in floating panels so the map can use the available width.

Public landing page is implemented:

- `/` is public and commercial.
- `/about`, `/how-it-works`, and `/contact` are independent public pages.
- `/login` remains the platform access route.
- `/privacy` and `/terms` are MVP legal placeholders.
- The public navbar is sticky, responsive, localized, and includes login plus language switching.
- The contact page includes a safe mailto demo request form and clearly states that no email backend is connected yet.

Operational UX corrections are implemented:

- Authenticated role shell uses a collapsible full-height sidebar and mobile drawer.
- The authenticated shell includes the language selector and keeps collapsed controls centered.
- Coordinator metric cards link to filtered operational views.
- `/coordinator/operations` provides the active operations board with active, pending, and attention views only.
- `/coordinator/drivers/[driverId]`, `/coordinator/locations/[locationId]`, and `/coordinator/vehicles/[vehicleId]` provide detail views.
- Driver detail shows a protected location map for the selected driver.
- Locations includes synchronized location cards and an event locations map before the create form.
- `/driver/transfers` shows current, upcoming, completed, and cancelled transfers for the signed-in driver only.
- `/driver/dashboard` now shows only Start shift while off shift; active shifts show duration, standby selection, and protected end shift.
- Transfer requests include luggage, estimated standard vehicle fit, capacity review flag, and optional flight information.
- Assignment engine considers luggage, capacity review, and extra airport/flight margin.

Coordinator metrics are implemented:

- `/coordinator/metrics` shows automation rate, coordinator intervention rate, average assignment time, completed/cancelled services, chained transfers, estimated empty mileage reduction, delays, services by driver, and vehicle utilization.
- Empty mileage is an MVP estimate based on event route distance and chained assignment reduction, not a billing-grade distance calculation.

Incident management is implemented:

- Drivers can report incidents from `/driver/dashboard`.
- Coordinator can review, resolve, or dismiss incidents from `/coordinator/incidents`.
- Active driver incidents block automatic assignment until they are closed.

Realtime refresh is implemented:

- Role shells subscribe to Supabase Realtime for event-scoped transfers, driver locations, and incidents.
- The UI refreshes server-rendered data after relevant database changes without polling.

Event context is implemented:

- Authenticated users must select an active event before entering operational dashboards.
- Users with one active event are routed directly into it.
- Users with multiple active events use `/select-event`.
- Users with no active events see a clear empty state.
- The selected event is persisted in `veyro_active_event_id` and validated server-side.
- Coordinator `Events` is no longer part of the operational sidebar; event creation is reserved for future organization/platform administration.

## Demo Seed

The demo seed creates Auth users and operational data, so it needs the Supabase service role key in `.env.local`:

```bash
SUPABASE_SERVICE_ROLE_KEY=
```

Run:

```bash
pnpm seed:demo
```

Demo login credentials:

- Coordinator: `coordinator@veyro-demo.local`
- Client: `client1@veyro-demo.local`
- Driver: `driver01@veyro-demo.local`
- Multi-event user: `multi@veyro-demo.local`
- No-event user: `noevent@veyro-demo.local`
- Disabled membership user: `disabled@veyro-demo.local`
- Password for all demo users: `Demo1234!`

Seed contents:

- 2 active events and 1 archived event for event-context checks.
- 4 hotels, 1 airport, 1 venue, 2 standby zones.
- 15 drivers.
- 12 vehicles.
- 30 transfers with chained services, manual assignments, cancelled services, active services, flight-related requests, luggage/capacity cases, and intentional conflicts.
- Open incidents and assignment failures for coordinator alerts.
- Active, disabled and archived memberships for zero/one/multiple event selection scenarios.
- Pending, expired, revoked, and accepted driver invitations.
- Active and revoked client join links.

## Testing Driver Location

1. Log in as a driver.
2. Start the shift from `/driver/dashboard`.
3. Click `Compartir ubicacion`.
4. Allow browser location permission.
5. Keep the driver dashboard open while testing.
6. Log in as coordinator and open `/coordinator/drivers`.
7. Confirm the driver shows an active location.
8. Retry automatic assignment from the transfer detail page.

Apply `supabase/migrations/20260714150000_driver_current_locations.sql` before testing location sharing. `driver_locations` then contains one current row per event and driver; each later browser update replaces that row through an upsert while the Live Map continues to receive Realtime updates.

## Verification

The auth phase final verification should pass:

```bash
CI=true pnpm exec vitest run
CI=true pnpm exec tsc --noEmit
CI=true pnpm exec eslint . --max-warnings=0
CI=true pnpm exec prettier --check .
CI=true pnpm exec next build --webpack
```
