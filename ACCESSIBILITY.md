# ACCESSIBILITY

## Baseline

Veyro must remain usable during high-pressure transport operations. Visual polish cannot reduce clarity, speed or keyboard access.

## Implemented

- Explicit labels remain on form controls.
- Buttons use visible text or accessible `aria-label` for icon-only controls.
- Focus states use `.focus-ring`.
- `prefers-reduced-motion` disables long transitions and animations.
- Themes respect `prefers-color-scheme`.
- Status badges include text, not color alone.
- Touch targets are at least 44px on shared buttons.
- Dense tables keep solid/elevated surfaces for readability.

## Contrast

- Primary text uses `--color-ink`.
- Secondary text uses `--color-muted`.
- Semantic colors are controlled through tokens.
- Glass surfaces include opacity, borders and fallback backgrounds.

## Keyboard

Interactive controls must remain reachable by keyboard:

- navigation links
- forms
- buttons
- map control buttons
- segmented controls
- modal/drawer close buttons

## Motion

Allowed:

- short hover/press transitions
- panel entry/exit
- subtle state changes

Avoid:

- looping decorative animation
- large animated blur areas
- motion that delays urgent operational actions

## Known Limitations

- The custom tile map is keyboard focusable and has keyboard-reachable controls, but full keyboard panning is not yet implemented.
- Deeper screen-reader testing with real Supabase data should be performed before a production launch.
