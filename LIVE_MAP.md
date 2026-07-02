# LIVE MAP

## Provider

The MVP live map uses an open web tile provider abstraction.

Map type layers:

- Standard: OpenStreetMap tiles.
- Satellite: Esri World Imagery tiles.
- Hybrid: Esri World Imagery with CARTO label overlay.
- Terrain: Esri World Topographic tiles.

No new dependency was added.

## Configuration

Default provider:

```bash
NEXT_PUBLIC_MAP_TILE_PROVIDER=open
```

To force the missing-provider state for testing:

```bash
NEXT_PUBLIC_MAP_TILE_PROVIDER=disabled
```

If Google Maps is added later, use:

```bash
NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=
```

Restrict public map keys by domain and enabled APIs.

## Features

Coordinator live map supports:

- map type selector
- zoom
- pan by dragging
- recenter
- fit visible drivers
- filter by driver status
- filter by vehicle status
- filter by transfer status
- show or hide official locations
- center on driver
- driver detail panel
- floating filters, drivers, and details panels
- active route overlay
- ETA and distance summary
- latest update indicator
- missing provider state
- no drivers state

## Current UX Fixes

- Controls are positioned inside the map container, not relative to the whole page.
- The main menu is a single floating control group: map type selector, Recenter, Fit drivers, Filters, Drivers, and Details.
- The driver search input was removed from the Live Map menu to reduce width and avoid overflow.
- The realtime status is a separate badge and does not overlap the main menu.
- Dragging the map prevents accidental text selection.
- Interactive controls stop pointer propagation so buttons, inputs and zoom remain usable.
- Zoom buttons update the internal zoom state with min/max bounds.
- Filters, Drivers and Details open as internal panels inside the map. On smaller screens they behave as an internal bottom sheet.
- The panel collision strategy uses the map container as the positioning context and renders panels inside a safe overlay area with internal left/right insets. On desktop/tablet the overlay aligns the panel to the left; the panel itself is `width: 100%` up to a capped `max-width`, so it cannot overflow left or right even when the sidebar changes the available map width.
- The menu material is slightly less transparent for better contrast while keeping the Liquid Glass look.

## Detail Maps

Driver detail and Locations reuse the same open tile provider as the Live Map. They expose a smaller control set: map type, recenter, fit markers/locations, zoom in and zoom out.

The individual maps are real interactive tile maps. They support pointer drag, wheel zoom, touch pinch, marker selection and manual recenter/fit actions. Initial centering is separated from current viewport state so users can explore freely after load; driver marker updates do not recenter the map automatically.

The Locations map uses a bounded responsive height and becomes sticky only inside the available-locations browsing section once a two-column layout fits. The selected-location details live with that sticky map block, while the Create Location form is outside the wrapper, so the sticky map naturally stops before the form.

## Privacy

The full live map is only mounted inside `/coordinator/live-map`, protected by the coordinator layout and server-side role guard.

Clients do not get this map and should only see their own assigned driver data in client transfer views.

## Cost Control

The current tile provider avoids paid routing calls. Route display is an MVP straight-line overlay and ETA uses existing deterministic approximation logic.

If a paid provider is added later:

- cache route results
- avoid recalculating routes on every render
- restrict API keys
- monitor usage quotas
- calculate routes server-side when private credentials are needed

## Limits

- Route geometry is not road-accurate yet.
- Route overlay is explicitly approximate and should not be presented as road routing.
- Tile providers are public web sources and should be reviewed for production terms.
- Background location tracking still depends on the driver dashboard staying open.
