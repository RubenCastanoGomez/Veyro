# Mobile Driver Maps and ETA

## Map boundary

The Driver service map uses MapLibre Native behind a small adapter. It shows the
Driver position, pickup, destination, active route, recenter and fit-route
controls. The map belongs to the transfer detail; there is no global tracking
map and no custom turn-by-turn navigation.

### Free base map

The initial base-map style is OpenFreeMap Liberty, backed by OpenStreetMap data.
Its public instance requires no registration or API key. MapLibre keeps provider
selection behind the map adapter, so a self-hosted style can replace the public
instance later without changing transfer domain logic.

MapLibre is native code and is not available in Expo Go. Adding or upgrading it
requires rebuilding and reinstalling the Development Build; ordinary JavaScript
changes continue to load through Metro.

While this screen is visible, the app refreshes only the Driver's own current
point every 15 seconds and stops that refresh in background. Route geometry is
cached separately for 60 seconds and is included when fitting map bounds.

## Routing endpoint

The mobile app never calls TomTom. It requests
`GET /api/mobile/v1/routing/driver-route?eventId=...&transferId=...` with its
Supabase bearer token. The Next.js endpoint:

1. validates the token with Supabase Auth;
2. resolves the Driver from `auth.uid()`;
3. verifies event and transfer assignment;
4. selects the current Driver location and stage target;
5. rate limits the actor;
6. calls the server-side RoutingProvider with an eight-second timeout;
7. returns a safe route DTO.

TomTom traffic routing is preferred. When the configured Haversine fallback is
used, it may supply a low-confidence ETA/distance estimate but returns no route
geometry; mobile therefore never draws a straight segment as though it were a
real road route. If neither provider is available the endpoint returns the
controlled `routing_unavailable` error. The TomTom key never enters Expo public
variables, the bundle or client logs.

## Cache and cancellation

TanStack Query caches the route for 60 seconds. Requests use an AbortSignal and
are cancelled on screen unmount or target change. Recalculation occurs after a
meaningful query invalidation/TTL or transfer state change, not every GPS
callback. The endpoint applies per-user rate limiting.

## ETA

The server response includes road distance, duration, estimated arrival,
provider and optional traffic delay. Mobile displays a simple ETA and does not
expose provider internals. Critical operational decisions remain server-side.

## External navigation

The Driver chooses Apple Maps (iOS), Google Maps or Waze. Only target
coordinates and a generic pickup/destination label are passed. Passenger name,
phone, service notes and internal metadata are never sent to another app. A
controlled message is shown when the selected handler is unavailable.

Every BFF request carries a random correlation ID. The server accepts only a
valid UUID or replaces it, and echoes it in the response without associating it
with tokens, coordinates or passenger data.

## Android smoke evidence

On 17 August 2026, the API 36 Development Build rendered OpenFreeMap through
MapLibre with Driver, pickup and destination markers, a blue TomTom road
polyline, fit/recenter controls and an observed ETA of 20 minutes. Back
navigation and reopening the route worked without a blank map or crash. The
external-navigation chooser exposed Google Maps and Waze using only the target
coordinate and generic label; launching a third-party trip was not performed.
