# Map UX Fixes

This phase corrected the coordinator Live Map layout and interactions.

## Controls

Controls are positioned relative to the map container:

- Top: one main menu with map type, recenter, fit drivers, filters, drivers and details
- Top/right flow: realtime status badge
- Bottom-right: zoom controls
- Floating drawer: filters, drivers or selected driver details

The control layout wraps on narrower screens and stays inside the map container.

Driver search was removed from the Live Map menu. The Drivers panel remains available for operational selection.

## Panel Bounds

Filters, Drivers and Details are rendered inside the map container rather than relative to the page. The map container remains the collision boundary:

- Mobile/tablet: a safe overlay area uses internal left and right insets and positions the panel like a bottom sheet.
- Desktop/tablet: the same safe overlay area aligns the capped panel to the map's internal left edge.
- The panel element no longer owns conflicting `left`/`right` desktop positioning; the wrapper owns bounds and the panel owns only `width: 100%` plus `max-width`.
- Long panel content scrolls vertically inside the panel.
- Only one panel can be open at a time.

## Drag Interaction

The map container uses `select-none` and prevents default pointer selection during drag. Interactive overlays stop pointer propagation so buttons and inputs remain accessible.

## Zoom

Zoom buttons update the map zoom state with bounds:

- Zoom in: max `18`
- Zoom out: min `3`

## Routing

Displayed transfer lines are approximate straight-line routes. Veyro does not yet use Google Routes, Mapbox Directions or road routing in this MVP block.

## Detail Maps

Driver detail and Locations now use the same open tile provider as the Live Map. They expose a smaller control set:

- map type
- recenter
- fit markers / fit locations
- zoom in
- zoom out

The detail map surface is interactive: mouse/touch drag pans the viewport, the wheel changes zoom, pinch gestures adjust zoom on touch devices, and markers/buttons stop pointer propagation so controls do not block map exploration. Initial centering happens once; subsequent realtime/prop changes update markers without forcing the viewport back unless the user explicitly presses Recenter or Fit.

The Locations map uses a responsive bounded height (`clamp`) so it does not stretch to the end of the page. From desktop widths where the two-column layout fits, the map/detail column is sticky only inside the locations browsing section, which keeps it visible while the available locations list and selected detail are in view and lets it stop before the Create Location form. The grid wrapper keeps overflow visible; Create Location remains outside that wrapper. Location cards are fully clickable buttons with `aria-pressed` for the selected state, while the detail link remains a separate action.
