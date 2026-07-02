# UX CORRECTIONS

## Scope

This correction phase keeps the existing Veyro MVP architecture and improves operational usability without rebuilding the product.

## Implemented

- Public landing now links to independent `/about`, `/how-it-works`, and `/contact` pages, with login access and a safe mailto demo request form.
- Public navigation is sticky, localized, includes a mobile drawer, and uses a slightly stronger glass background for contrast over scrolling content.
- Authenticated role shell removes the duplicated top navigation and uses a content-height fixed sidebar on desktop. The coordinator sidebar no longer includes Events as an operational section, keeps only a `max-height` safety limit for short screens, and the main content reserves `288px` expanded or `128px` collapsed from the left edge.
- Authenticated sidebar is navigation-only; language, theme, profile identity and logout moved to a compact top-right account toolbar.
- Mobile role navigation opens as a drawer and closes on navigation or outside click.
- Coordinator dashboard metric cards link to filtered operational views.
- Operations now focuses on active, pending and attention states only.
- Locations, vehicles, and drivers show existing records first, with creation forms moved below the listings.
- Locations now include a synchronized event map before the creation form.
- Driver cards open a coordinator driver detail route.
- Driver detail includes a protected location map for the selected driver.
- Location and vehicle cards open read-only detail routes.
- Coordinator operations board is available at `/coordinator/operations`.
- Driver assigned transfers are available at `/driver/transfers`.
- Driver dashboard shift flow now shows only Start shift when off shift, then duration, standby selection, and protected End shift while active.
- Live Map controls are positioned inside the map container, zoom works through state updates, and map dragging no longer selects overlay text.
- Live Map search was removed; the main menu is now one compact floating control group.
- Map panels are internal to the map. They render inside a safe overlay area with left/right insets, align to the left on desktop/tablet, and use a capped panel width to prevent clipping on either edge.
- Driver detail and Locations use real tile maps rather than placeholder-style coordinate surfaces.
- Driver detail, location detail and Locations maps can be panned and zoomed with pointer, wheel and touch gestures. Recenter and Fit are explicit actions and marker updates do not steal the viewport after the user explores.
- English and Spanish coverage was expanded across detail pages, maps, forms, statuses, validation messages, action results and public/error pages.
- Authenticated users now pass through an event context gate: one active event opens directly, multiple active events show `/select-event`, and no active events show a clear empty state.
- The compact authenticated toolbar now shows the current event and lets multi-event users switch context.
- Location cards are fully clickable buttons with accessible selected state while the detail link remains separate.
- The Locations map/detail block is sticky within the available-locations browsing section from desktop widths where two columns fit, so it follows the list and selected detail, then stops before the Create Location form. The browsing grid keeps `overflow-visible` so the sticky aside is not trapped by an intermediate scroll container.

## Notes

- Event creation is intentionally unavailable to normal operational coordinators. The recommended future change is an organization-level permission such as `event_admin` or `owner` and a separate administration surface.
