# RESPONSIVE GUIDELINES

## Target Widths

Check layouts at:

- 360px
- 375px
- 390px
- 430px
- 768px
- 1024px
- 1280px
- 1440px
- 1920px

## App Shell

- Desktop uses a 248px floating navigation rail.
- Mobile uses a fixed bottom tab bar with horizontal overflow.
- Main content uses `overflow-x-hidden` at shell level to prevent accidental horizontal scroll.
- Page content keeps bottom padding on mobile so the tab bar does not cover actions.

## Coordinator

- Keep high operational density on desktop.
- Tables remain tables on larger screens with `table-surface`.
- Use horizontal scrolling only inside table containers.
- Alerts and incidents should stay above decorative metrics.

## Driver

- Driver screens are optimized around one-hand mobile use.
- Primary actions use large buttons.
- Current service receives the most prominent visual treatment.
- Secondary details remain in elevated cards.

## Client

- Client screens prioritize request creation and current ETA/status.
- Internal assignment complexity should stay hidden.
- Cards and action targets must remain comfortable on narrow screens.

## Live Map

- The map is the main surface.
- Controls float above the map and wrap on small screens.
- Zoom controls stay compact.
- Detail panels should avoid covering too much map area.

## Rules

- Do not scale font size with viewport width.
- Avoid fixed widths without `minmax`, wrapping or overflow containers.
- Avoid modals larger than the viewport.
- Keep touch targets at least 44px when interactive.
