# DESIGN SYSTEM

## Direction

Veyro uses a premium B2B interface built around navy, warm white and restrained
neutral surfaces. Translucent materials remain available for compact navigation
and overlays, while operational screens prioritize legibility and density.

## Tokens

Core tokens live in `app/globals.css` and are exposed to Tailwind through `tailwind.config.ts`.

### Color Tokens

- `--color-brand`: Veyro Navy (`#0A2342`).
- `--color-brand-deep`: Deep Navy (`#04162B`).
- `--color-brand-foreground`: Warm White (`#F7F4EC`).
- `--color-accent`: supporting blue (`#2F7FD9`).
- `--color-surface`: main app background.
- `--color-panel`: translucent panel base.
- `--color-panel-elevated`: elevated panel base.
- `--color-panel-solid`: stable readable surface for forms and tables.
- `--color-line`: borders and dividers.
- `--color-ink`: primary text.
- `--color-muted`: secondary text.
- `--color-action`: primary command color; Veyro Navy in light mode and an accessible blue in dark mode.
- `--color-success`, `--color-warning`, `--color-danger`, `--color-info`: semantic states.

### Material Tokens

- `.material-glass-subtle`: low emphasis filters, bars and secondary controls.
- `.material-glass-regular`: navigation, floating controls and compact panels.
- `.material-glass-readable`: stronger glass overlay for persistent chrome that scrolls over varied content.
- `.material-glass-prominent`: modals, drawers, driver service cards and important panels.
- `.material-glass-dark`: dark overlay material for future map/media overlays.
- `.material-solid`: stable surface for dense content.
- `.material-elevated`: cards, forms and tables that need high legibility.

All glass materials include blur, saturation, translucent border, inner highlight and a solid fallback for browsers without `backdrop-filter`.

## Radii

- Small: `12px`
- Medium: `18px`
- Large: `24px`
- Extra large: `30px`
- Pill: `999px`

## Shadows

- `--shadow-soft`: small controls and low elevation.
- `--shadow-elevated`: readable cards and tables.
- `--shadow-floating`: navigation, drawers and prominent panels.
- `--shadow-glass`: translucent material depth.
- `--shadow-glow`: primary action emphasis only.

## Typography

The approved wordmark is `VEYRO` and the tagline is `Smart Event Mobility`.
The interface stack remains system-native:

```css
-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", Inter, system-ui, ui-sans-serif, "Segoe UI", sans-serif
```

No proprietary font files are bundled. Letter spacing remains zero in product
UI; hierarchy uses size and weight.

## Components

Updated shared components:

- `Button`
- `ActionButton`
- `GlassCard`
- `GlassSurface`
- `MetricCard`
- `StatusPill`
- `AlertPanel`
- `Input`
- `SelectField`
- `Textarea`
- `SearchField`
- `SegmentedControl`
- `FilterBar`
- `Modal`
- `Drawer`
- `EmptyState`
- `LoadingState`
- `ThemeToggle`
- `RoleNav`

Updated product patterns:

- Content-height fixed sidebar for authenticated roles on desktop; it uses `height: fit-content` with a viewport `max-height` only as a safety limit, so the panel ends after the last navigation item instead of filling the viewport. The main content reserves horizontal space for expanded and collapsed widths.
- Mobile navigation drawer triggered from a compact floating control.
- Floating live-map panels for filters, drivers, and details.
- Compact real-map surfaces for driver detail and event locations.
- Compact resource cards for locations, vehicles, and drivers.
- Stable table surfaces for dense operational views such as `/coordinator/operations`.
- Sticky public navigation with mobile drawer and language selector.
- Authenticated account toolbar in the top-right content area for language, theme, profile identity and logout.

## States

Controls include hover, pressed, disabled and visible keyboard focus. Status badges use semantic colors and text labels so information is not color-only.

## Localization

Visible shared navigation and control copy should use `useT()` or server `translate()` rather than hardcoded strings. The language selector is compact enough for public nav, login, mobile drawers and the authenticated account toolbar.

## Map Surfaces

Operational map controls should live inside the map container. Use one main floating menu for primary map controls and keep status badges, zoom controls and panels as separate internal overlays. Floating panels should render inside a safe internal overlay area that provides left and right insets, align to the left on desktop/tablet, then cap the panel width inside that area.

Detail maps reuse the same tile provider and avoid placeholder backgrounds. They must keep pointer drag, wheel zoom and touch pinch enabled, with controls stopping propagation instead of placing an invisible overlay over the map. Initial centering is separate from the live viewport; Recenter and Fit are explicit user actions.

## Themes

The app supports:

- light theme
- dark theme
- `prefers-color-scheme`
- manual toggle through `ThemeToggle`

The selected theme is stored as `veyro-theme`.
