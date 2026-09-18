# Veyro Branding

## Identity

- Product name: `Veyro`
- Wordmark: `VEYRO`
- Tagline: `Smart Event Mobility`
- Character: premium, technological, professional, minimal and international.

The approved reference combines a V, a road and a location pin. That symbol
must not be redrawn, approximated or extracted from the supplied presentation
image. The repository does not currently contain the approved clean SVG or a
transparent master PNG.

## Asset status

`app/icon.svg` and the PNG files under `apps/mobile/assets` are legacy technical
placeholders. They keep the existing web and native build pipelines operational,
but they are not the approved Veyro symbol and must not be used as a source
master.

Before store or production-brand release, replace these placeholders from the
approved master:

- web favicon and relevant browser icons;
- Apple touch icon;
- iOS app icon;
- Android adaptive foreground icon;
- native splash mark;
- social sharing artwork when supplied.

Until that master arrives, runtime surfaces use only the approved `VEYRO`
wordmark and tagline. No substitute symbol or reconstructed mark is introduced.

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
- Do not publish final icons until the approved clean symbol master is supplied.

## Demo identity

Demo accounts continue to use the `veyro-demo.local` domain and the
`Veyro Demo Org` organization name. Branding changes do not alter demo access or
application behavior.
