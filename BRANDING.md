# BRANDING

## Product Name

The product is called **Veyro**.

Default metadata:

- Product name: `Veyro`
- Default title: `Veyro`
- Title template: `%s | Veyro`
- Description: `Una plataforma inteligente para automatizar y optimizar transfers, shuttles, drivers y vehículos en eventos.`

## Wordmark

The MVP uses a text-based wordmark rendered by `src/components/brand/wordmark.tsx`.

It combines the word `Veyro` with a simple CSS symbol built from gradients and geometric shapes. No external logo asset is required.

## Demo Identity

Demo users use the `veyro-demo.local` domain:

- `coordinator@veyro-demo.local`
- `client1@veyro-demo.local`
- `driver01@veyro-demo.local`

Demo organization:

- `Veyro Demo Org`

## Root Folder Rename

The current workspace is open at:

```bash
/Users/rubeengomez_/Documents/New project
```

Because the active Codex workspace points to that folder, renaming it while the project is open may break the running session and local paths.

To rename it safely, close or reopen the workspace from the parent folder and run:

```bash
cd /Users/rubeengomez_/Documents
mv "New project" Veyro
cd Veyro
```

After that, reopen the project in Codex from `/Users/rubeengomez_/Documents/Veyro`.
