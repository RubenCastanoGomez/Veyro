# Veyro Mobile

Technical Expo foundation for the future Veyro mobile application. Phase 0.2 validates the monorepo, route trees, shared packages, environment identities and build tooling. It does not connect to user or business data.

## Requirements

- Node.js 22.13 or newer (the workspace currently validates with Node 22.16)
- pnpm 11
- Xcode and an iOS Simulator for local iOS builds
- Android Studio and an Android emulator for local Android builds
- An Expo account for EAS project linking and remote builds

Install the complete workspace from the repository root:

```bash
pnpm install --frozen-lockfile
```

## Commands

Run these from the repository root:

```bash
pnpm mobile:start
pnpm mobile:start:dev-client
pnpm mobile:ios
pnpm mobile:android
pnpm mobile:prebuild
pnpm mobile:typecheck
pnpm mobile:lint
pnpm mobile:test
pnpm mobile:doctor
pnpm mobile:config
pnpm mobile:export
```

`mobile:ios` and `mobile:android` create local native projects through Continuous Native Generation. Generated `ios/` and `android/` directories are ignored and are not the source of truth.

## Development Builds

Expo Development Builds are the primary development environment. Expo Go is not supported as the main Veyro runtime because future phases require native capabilities and controlled native dependency versions.

Create the remote Android development client from `apps/mobile`:

```bash
pnpm dlx eas-cli@21.0.3 build --platform android --profile development
```

After installing the EAS-provided APK on a device or emulator:

1. Start Metro with `pnpm mobile:start:dev-client`.
2. Open the installed Veyro Dev client.
3. Use the same local network or start Expo with `--tunnel` when LAN discovery is unavailable.

The current shell opens at `/bootstrap` and provides structural links to Auth, event selection, Driver, Client, Coordinator, Unauthorized, Offline and Upgrade Required route trees. These routes do not implement authentication or business behavior.

The complete clean-clone, installation, Metro and troubleshooting checklist is
in [MOBILE_DEVELOPMENT_BUILD.md](../../docs/MOBILE_DEVELOPMENT_BUILD.md).

## Structure

- `app/`: Expo Router route files and role groups
- `src/components/`: small React Native primitives
- `src/features/`: structural bootstrap and shell features
- `src/config/`: environment and public configuration
- `src/theme/`: system light/dark tokens
- `src/services/`: reserved for the next phase's adapters
- `src/storage/`: reserved for future secure persistence
- `src/test/`: test setup and shared render helpers

The app imports domain types, validation, translations and mobile API contracts directly from the `@veyro/*` workspace packages. Do not copy those definitions into this app.

## Environments

Set `VEYRO_APP_ENV` and the matching `EXPO_PUBLIC_APP_ENV` to select an
identity:

| Environment | Name          | iOS / Android identifier | Scheme          |
| ----------- | ------------- | ------------------------ | --------------- |
| development | Veyro Dev     | `com.veyro.app.dev`      | `veyro-dev`     |
| staging     | Veyro Staging | `com.veyro.app.staging`  | `veyro-staging` |
| production  | Veyro         | `com.veyro.app`          | `veyro`         |

Copy `.env.example` to a local ignored environment file when public configuration is needed. Every `EXPO_PUBLIC_*` value is embedded in the client and must be safe to expose. Never add service-role keys, routing secrets, mail credentials, APNs credentials or FCM service accounts.

The shell remains navigable when API and Supabase public values are empty and
shows a controlled configuration-incomplete status instead of crashing.

## EAS

`eas.json` defines:

- `development`: internal Development Build using the development identity
- `preview`: internal release-like build using staging
- `production`: store build with remote version auto-increment

The app is linked to the public EAS project
`@rubencastano/veyro-mobile`. Its non-secret project ID and owner are stored in
`app.config.ts`.

The first Android Development Build completed successfully on 23 July 2026.
See its reproducible record and installation instructions in
[MOBILE_DEVELOPMENT_BUILD.md](../../docs/MOBILE_DEVELOPMENT_BUILD.md).

Manual setup still required:

1. Configure Apple Developer team, App Store Connect and signing.
2. Configure Google Play Console and Android signing.
3. Configure APNs and FCM in the later push-notification phase.
4. Create the development, staging and production EAS environments with their public values.
5. Transfer the EAS project to the organization account before production governance requires it.

Development Builds are manual. CI validates Expo config, Expo Doctor and an
Android export but does not request remote EAS builds or store submissions.

The EAS environment named `staging` is a custom environment and currently
requires an Expo Production or Enterprise plan. On accounts without custom
environments, use the built-in `preview` EAS environment while retaining the
staging app identity, or provision the required plan before the first preview
build.

## Validation

```bash
pnpm mobile:typecheck
pnpm mobile:lint
pnpm mobile:test
pnpm mobile:doctor
pnpm mobile:config
pnpm --filter @veyro/mobile export:android
```

Workspace CI runs those checks together with shared-package boundaries, formatting, the web test suite and the Next.js Webpack build.

## Deferred Work

There is no real login, Supabase client, session restoration, event context, role guard, database access, Realtime, SQLite, push notification, map, location, tracking, transfer, shift or incident behavior in this phase.

See [MOBILE_APP_ARCHITECTURE.md](../../MOBILE_APP_ARCHITECTURE.md) for the authoritative mobile architecture and phase sequence.
