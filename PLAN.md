# PLAN

## Goal

Build a responsive B2B SaaS MVP for event mobility operations: transfers, shuttles, drivers, vehicles, realtime status, and automatic assignment with coordinator exception handling.

## Phase 1 Scope

- Initialize the Next.js App Router project.
- Configure TypeScript, Tailwind, ESLint, Prettier, Vitest, and Supabase clients.
- Create the initial Supabase schema and Row Level Security foundations.
- Define domain types.
- Implement Supabase Auth entry points.
- Implement role-aware protected routes.
- Create empty dashboards for client, driver, and coordinator roles.
- Document installation and local setup.

## Delivery Rules

- Keep TypeScript strict.
- Validate critical inputs with Zod.
- Keep business logic out of UI components.
- Do not add integrations that block local development.
- Use a map/routing abstraction before adding Google Maps directly.
- Compile and lint before moving to the next phase.

## Current Status

Phase 1 baseline implemented and verified.

Phase 2 operational resources implemented and verified:

- Events.
- Event configuration page.
- Locations.
- Vehicles.
- Drivers.
- Driver vehicle assignment.
- Driver standby assignment.
- Basic driver shift controls.

Phase 3 transfer request lifecycle implemented and verified:

- Client transfer request form.
- Immediate and scheduled pickup validation.
- Transfer details.
- Active transfer view.
- Transfer history.
- Transfer event logging on creation and cancellation.
- Coordinator transfer supervision page.

Manual operations bridge implemented and verified:

- Coordinator can manually assign driver and vehicle to a transfer.
- Transfer status changes to `assigned`.
- Assignment attempts and transfer events are logged.
- Driver dashboard shows assigned current and upcoming services.
- Driver can confirm and advance service lifecycle through a guarded SQL function.

Assignment engine initial implementation completed and verified:

- Pure assignment module in `src/lib/assignment-engine`.
- Driver and vehicle filtering.
- ETA approximation with haversine distance.
- Cost-based candidate ranking.
- Basic chained transfer preference.
- Coordinator auto-assign button for requested transfers.
- Failed assignment metadata stored for coordinator follow-up.

Phase 4 basic tracking implemented and verified:

- Driver dashboard can share current browser location.
- Location updates are sent every 15 seconds while sharing is active.
- Driver latest known location is synced through `driver_locations`.
- Coordinator driver list shows location freshness and coordinates.
- Automatic assignment can now use recent driver location data.

Coordinator alerts initial implementation added:

- Operational alert rules are isolated in `src/features/operations/alerts.ts`.
- Coordinator dashboard shows real alert state instead of a fixed healthy state.
- New `/coordinator/alerts` page lists critical alerts, warnings, open incidents, and transfers that need attention.
- Alert rules cover blocked transfers, urgent/VIP risk, stale driver location, drivers without vehicles, non-operational vehicles, open incidents, and demand exceeding eligible drivers.

Coordinator Live Map MVP added:

- New `/coordinator/live-map` page.
- Drivers with known location are plotted on a visual operational map.
- Event locations are plotted as reference points.
- Driver freshness, status, vehicle, and active transfers are visible.
- The map model is isolated in `src/features/operations/live-map.ts` so a real maps provider can replace the visual layer later.

Phase 7 metrics started:

- New `/coordinator/metrics` page.
- Metrics module isolated in `src/features/operations/metrics.ts`.
- Calculates automation rate, coordinator intervention rate, average assignment time, completed/cancelled services, estimated empty mileage reduction, chained transfers, delays, services by driver, and vehicle utilization.

Phase 7 demo seed added:

- New `scripts/seed-demo.mjs`.
- Adds demo Auth users through Supabase Admin.
- Seeds one event, official locations, vehicles, drivers, transfers, transfer history, assignment attempts, driver locations, and incidents.
- Exposed through `pnpm seed:demo`.

MVP hardening added:

- Drivers can report incidents from `/driver/dashboard`.
- Coordinators can review, move to under review, resolve, or dismiss incidents from `/coordinator/incidents`.
- Resolving an active incident clears the driver block and restores an operational driver status.
- Role layouts subscribe to Supabase Realtime for transfers, transfer events, driver locations, and incidents.
- `MVP_CHECKLIST.md` and `DEPLOYMENT.md` document QA and deployment.

Commercial presentation block added:

- Product rebranded to Veyro.
- Public `/` landing page added.
- Visual system refreshed with glass surfaces, theme tokens, light/dark mode, reusable components, and role navigation active states.
- Coordinator dashboard redesigned for active operations, alerts, drivers, vehicles, incidents, and upcoming services.
- Live map upgraded to real tile-based map with map type selector, pan, zoom, filters, search, route overlay, and details panel.

Operational UX correction block added:

- Landing navigation, about, how-it-works, and contact sections improved.
- Authenticated shell simplified with full-height collapsible sidebar and mobile drawer.
- Live map uses horizontal space better with floating filters, drivers, and details panels.
- Dashboard metric cards now link to filtered operational views.
- Locations, vehicles, and drivers list existing records before creation forms.
- Coordinator detail routes added for drivers, locations, and vehicles.
- `/coordinator/operations` added as the first adaptable operations board.
- `/driver/transfers` added for assigned driver services.
- Transfer requests now include luggage, capacity confidence, capacity review, and flight context.
- Assignment engine considers conservative capacity and flight-related safety margin.
