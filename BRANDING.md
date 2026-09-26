# Veyro Branding

## Identity

- Product name: `Veyro`
- Wordmark: `VEYRO`
- Tagline: `Smart Event Mobility`
- Character: premium, technological, professional, minimal and international.

The approved reference combines a V, a road and a location pin. That symbol
must not be redrawn, approximated or extracted from the supplied presentation
image.

## Asset source of truth

The immutable approved masters live in `assets/brand/master`:

- `veyro-symbol.svg` and `veyro-symbol-navy.svg`: official navy vector;
- `veyro-symbol-offwhite.svg`: official warm-white vector;
- the corresponding `4096x4096` transparent PNG masters.

Do not edit geometry, redraw the mark or promote a derived asset back to master.
Web-served vector copies under `public/brand` and every raster below are derived
from these files.

| Derived target                 | Output                                 |
| ------------------------------ | -------------------------------------- |
| Web lockups                    | `public/brand/*.svg`                   |
| Favicons and Apple touch icon  | `public/icons`                         |
| PWA regular and maskable icons | `public/icons`                         |
| OpenGraph/Twitter artwork      | `public/images/veyro-open-graph.png`   |
| iOS/Android app icon           | `apps/mobile/assets/icon.png`          |
| Android adaptive foreground    | `apps/mobile/assets/adaptive-icon.png` |
| Native splash mark             | `apps/mobile/assets/splash-icon.png`   |
| Mobile runtime lockups         | `apps/mobile/assets/brand`             |

Launcher and PWA icons use Veyro Navy behind the warm-white symbol. Adaptive
foregrounds retain transparent padding so circle, rounded-square and squircle
masks do not crop the mark. The splash uses only the warm-white symbol on the
configured Deep Navy background.

## Core palette

| Token       | Value     | Use                                               |
| ----------- | --------- | ------------------------------------------------- |
| Veyro Navy  | `#0A2342` | Primary brand, navigation and light-theme actions |
| Deep Navy   | `#04162B` | Premium dark surfaces and splash background       |
| Warm White  | `#F7F4EC` | Brand foreground and light background             |
| Accent Blue | `#2F7FD9` | Focus, routes and supporting emphasis             |

Neutral and semantic colors live in `app/globals.css` for web and
`apps/mobile/src/theme/tokens.ts` for mobile. Operational status colors remain
separate from the brand palette.

## Typography

Veyro keeps the existing system stack. Hierarchy comes from weight and size; no
external font or proprietary file is bundled.

## Usage rules

- Use navy for navigation, brand surfaces and primary actions.
- Use warm white for foreground on navy and spacious light backgrounds.
- Keep success, warning, danger, incident, offline and transfer-state colors
  semantically distinct.
- Never use the full reference image as a logo or runtime asset.
- Never place the wordmark or tagline inside the small app icon.
- Regenerate every derivative from `assets/brand/master`; never edit a raster
  derivative manually.

## Demo identity

Demo accounts continue to use the `veyro-demo.local` domain and the
`Veyro Demo Org` organization name. Branding changes do not alter demo access or
application behavior.
