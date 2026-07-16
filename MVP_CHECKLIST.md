# MVP CHECKLIST

## Operational Flow

- Coordinator can create and configure an event.
- Coordinator can add locations by address search and marker confirmation, plus vehicles, drivers, standby zones, and vehicle assignments.
- Client can request an immediate or scheduled transfer.
- Client transfer creation immediately runs automatic assignment and ends in `assigned` or `needs_attention`.
- Coordinator can manually assign a transfer.
- Coordinator can trigger automatic assignment.
- Coordinator can reject only `needs_attention` transfers, record a client-facing reason, and notify the client through email or persistent UI fallback.
- Assignment engine filters drivers, vehicles, capacity, incidents, location freshness, and schedule conflicts.
- Assignment engine prioritizes simple chained services when a previous drop-off is near the next pickup.
- Driver can start shift, go standby, share location, confirm service, advance service states, and complete.
- Driver standby keeps the shift active and uses a selected standby-compatible location.
- Driver cannot end shift while assigned to an active transfer.
- Client can view active transfers, history, assignment status, assigned driver/vehicle, and ETA fields.
- Client can view a safe nearby-driver count and the current RoutingProvider ETA for the assigned driver without access to driver locations.
- Driver arrival is idempotent, visible to the client, and triggers one transactional notification attempt.
- Coordinator can supervise transfers, drivers, alerts, live map, metrics, and incidents.
- Driver can report an incident from the dashboard.
- Coordinator can mark incidents as under review, resolved, or dismissed.
- Closed incidents clear the active driver incident and restore an operational driver status.
- Supabase Realtime refreshes role surfaces for transfers, transfer events, driver locations, and incidents.
- Driver location sharing keeps one current row per event and driver instead of accumulating tracking history.
- Client transfer requests capture luggage, standard vehicle fit confidence, and optional flight context.
- Assignment engine applies conservative capacity review and extra safety margin for flight-related pickups.
- Assignment decisions persist score components, routing estimates, margins and explanation codes.
- Automatic assignment has deterministic coverage for best-candidate selection, capacity, stale locations, adjacent services, airport buffers, attention-required outcomes, protected assignments, and event isolation.
- TomTom road routing has a manual smoke-test command that reports traffic-aware and no-traffic duration without exposing the API key.
- Concurrent automatic requests use an atomic event/driver claim and cannot silently double-book an overlapping driver.
- Rejected transfers are terminal and excluded from automatic assignment, manual assignment, and active transfer lists.
- Driver can view assigned transfers from `/driver/transfers`.
- Coordinator can use `/coordinator/operations` as the first operational board.

## Presentation Flow

- Public `/` landing page loads without authentication.
- Public `/about`, `/how-it-works`, and `/contact` pages load without authentication.
- `/login` remains accessible from the landing page.
- Language selector works in public pages, login and authenticated shells.
- Product name is Veyro across UI and documentation.
- Light and dark themes are available.
- Coordinator dashboard prioritizes active transfers, pending transfers, available drivers, busy drivers, incidents, vehicles, alerts, live map and upcoming services.
- Coordinator live map supports map type selector, zoom, pan, recenter, fit drivers, status filters, search, location visibility, route overlay and driver detail panel.
- Live map filters include driver status, vehicle status, and transfer status in floating panels.
- Driver detail includes a map for the selected driver's last known location.
- Locations includes synchronized cards and an event locations map.
- Client navigation does not expose coordinator live map.

## Demo Data

- Demo seed creates one event, official locations, vehicles, drivers, transfers, history, assignment attempts, locations, and incidents.
- Demo users:
  - `coordinator@veyro-demo.local`
  - `client1@veyro-demo.local`
  - `driver01@veyro-demo.local`
  - `multi@veyro-demo.local`
  - `noevent@veyro-demo.local`
  - `disabled@veyro-demo.local`
- Demo password: `Demo1234!`
- Demo invitation tokens printed by `pnpm seed:demo`:
  - pending driver invite: `demo-driver-pending-token`
  - active client join link: `demo-client-join-token`

## Manual QA

1. Log in as coordinator and confirm `/coordinator/dashboard` shows the seeded event.
2. Open `/coordinator/alerts` and confirm alerts are listed.
3. Open `/coordinator/live-map` and confirm driver/location markers render.
4. Open `/coordinator/metrics` and confirm metrics are calculated.
5. Log in as client and create a transfer from `/client/transfers/new`.
6. Log in as coordinator, confirm the transfer was automatically evaluated, inspect the decision, and retry or assign manually when attention is required.
7. Log in as driver and confirm the assigned service from `/driver/dashboard`.
8. Advance the driver service through pickup, passenger onboard, and completed.
9. Report an incident from the driver dashboard.
10. Log in as coordinator, open `/coordinator/incidents`, and resolve the incident.
11. Confirm the driver is no longer blocked by an active incident.
12. Open `/` while logged out and confirm the landing page appears.
13. Click `Access platform` and confirm `/login` opens.
14. Open `/coordinator/live-map` and switch between map, satellite, hybrid and terrain.
15. Filter drivers by status and search by vehicle or driver identifier.
16. Open `/coordinator/operations` and confirm transfers can be searched, filtered, sorted, and opened.
17. Create a client transfer with luggage and `Not sure` capacity; confirm coordinator sees capacity review.
18. Create a flight-related transfer; confirm driver and coordinator can see the flight number.
19. Switch language to Spanish and English from the public nav and authenticated sidebar.
20. Open `/about`, `/how-it-works`, and `/contact` from the public navbar.
21. Start a driver shift, select a standby location, reload, and confirm the duration continues.
22. Confirm End shift is blocked while the driver has an active transfer.
23. Open a driver detail page and confirm only that driver's map context is shown.
24. Open Locations, click a location card, and confirm the map marker is highlighted.
25. Create a location by searching an address, selecting a suggestion, dragging the marker, and saving.
26. Log in as `multi@veyro-demo.local` and confirm `/select-event` appears.
27. Select an event and confirm the dashboard matches that event role.
28. Log in as `noevent@veyro-demo.local` and confirm the no-active-events state blocks dashboards.
29. Confirm `Events` is not present in the coordinator sidebar.
30. Open `/register`, create a base account, and confirm no dashboard loads without event membership.
31. From `/coordinator/drivers`, invite a driver by email and confirm the pending invitation row appears.
32. Open `/invite/demo-driver-pending-token` and confirm the page requires login or registration before accepting.
33. Open `/join/demo-client-join-token` and confirm it grants only client access after authentication.
34. Share a driver's location through several updates and confirm Supabase still contains one `driver_locations` row for that event and driver.
35. Confirm the coordinator Live Map moves the existing marker after an update without creating a duplicate marker.
36. Use `/forgot-password` and `/reset-password` to confirm recovery copy and form validation are translated.
37. Resend a pending/expired driver invitation and confirm the previous link fails while the new link works.
38. Revoke a driver invitation and confirm the link can no longer be accepted.
39. Confirm `/auth/callback` handles Supabase `code` and `token_hash` links without redirecting to `/login?error=callback` for valid links.
40. Open a client transfer and confirm only an aggregate nearby-driver count is shown; the configured default radius is 50 metres.
41. Assign a driver with a current location and confirm the client ETA refreshes without exposing the routing provider or coordinates.
42. Mark arrival twice as the assigned driver and confirm one arrival event and at most one client email are created.

## Known MVP Limits

- Live map is a provider-ready visual map, not Google Maps SDK yet.
- Routing and ETA use TomTom road and traffic estimates during the pilot. Haversine is an explicit low-confidence fallback only and is disabled by default.
- Realtime updates refresh pages instead of doing granular local state merging.
- Driver tracking works while the browser page is open.
- Flight fields are manually entered; there is no live flight status API yet.
- No native mobile app, push notifications, WhatsApp, billing, or offline mode.
- Event creation is not available to normal operational coordinators; organization/platform administration is a future surface.
- `EMAIL_PROVIDER=none` is a local/demo mode that returns copyable links. Configure a real provider before a pilot that depends on email delivery.
- `GEOCODING_PROVIDER=photon` enables free low-volume development address search. The public Photon service has no availability guarantee. Configure `GEOCODING_PROVIDER=google` and a server-side key, or a self-hosted provider, before a paid pilot or production deployment that depends on reliable geocoding.
