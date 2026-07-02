# LIQUID GLASS GUIDELINES

## Where To Use Glass

Use glass for functional floating layers:

- role navigation
- mobile tab bar
- floating headers
- live map controls
- search and filter bars
- segmented controls
- modals
- drawers
- driver current-service card
- compact context panels

## Where Not To Use Glass

Avoid strong glass on:

- dense tables
- long forms
- large blocks of operational text
- map tile layer itself
- timelines with many rows
- incident descriptions that need high contrast

Use `material-elevated` or `material-solid` for those areas.

## Variants

- `glass-subtle`: secondary filters and low emphasis controls.
- `glass-regular`: sidebars, navigation and normal floating panels.
- `glass-prominent`: current-service card, modal, drawer and important overlays.
- `glass-dark`: future overlays on media/map contexts when light glass has insufficient contrast.

## Contrast

Glass must never be the only source of separation. Every glass surface should include:

- semantic text color
- visible border
- enough opacity for readability
- stable fallback surface
- clear focus ring on interactive elements

## Performance

- Limit simultaneous blurred surfaces on map pages.
- Do not animate large blurred panels continuously.
- Prefer transform and opacity transitions.
- Use CSS transitions instead of animation dependencies.

## Fallbacks

`app/globals.css` includes an `@supports not` fallback that makes glass surfaces nearly solid when `backdrop-filter` is unavailable.

## Themes

Light theme uses bright translucent panels over soft neutral-blue backgrounds. Dark theme uses deep blue/black surfaces with subtle borders and reduced saturation. Both themes preserve text contrast and operational clarity.
