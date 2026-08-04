# Veyro Mobile

Expo application for Veyro. Phase 1.0 connects the technical shell to Supabase
Auth, restores encrypted sessions, loads the signed-in user's profile and event
memberships, and enforces event-role route guards. Operational business features
are still intentionally deferred.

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

The app opens at `/bootstrap`. It validates public configuration, restores the
session, loads the authorized profile and memberships, resolves the active event
and enters the Driver, Client or Coordinator tree. Direct deep links pass through
the same guards.

The complete clean-clone, installation, Metro and troubleshooting checklist is
in [MOBILE_DEVELOPMENT_BUILD.md](../../docs/MOBILE_DEVELOPMENT_BUILD.md).

## Structure

- `app/`: Expo Router route files and role groups
- `src/components/`: small React Native primitives
- `src/features/auth/`: Supabase Auth provider, login and recovery
- `src/features/event-context/`: profile, memberships and active event
- `src/features/network/`: connectivity state
- `src/features/navigation/`: role guards
- `src/features/`: bootstrap, controlled status screens and role shells
- `src/config/`: environment and public configuration
- `src/theme/`: system light/dark tokens
- `src/services/`: Supabase singleton, lifecycle, Query Client and safe logger
- `src/storage/`: encrypted SecureStore adapter
- `src/test/`: test setup and shared render helpers

The app imports domain types, database types, validation, translations and
mobile API contracts directly from the `@veyro/*` workspace packages. Do not
copy those definitions into this app.

## Environments

Set `VEYRO_APP_ENV` and the matching `EXPO_PUBLIC_APP_ENV` to select an
identity:

| Environment | Name          | iOS / Android identifier | Scheme          |
| ----------- | ------------- | ------------------------ | --------------- |
| development | Veyro Dev     | `com.veyro.app.dev`      | `veyro-dev`     |
| staging     | Veyro Staging | `com.veyro.app.staging`  | `veyro-staging` |
| production  | Veyro         | `com.veyro.app`          | `veyro`         |

Copy `.env.example` to `.env.local` inside `apps/mobile`. Every
`EXPO_PUBLIC_*` value is embedded in the client and must be safe to expose.
Never add service-role keys, routing secrets, mail credentials, APNs credentials
or FCM service accounts.

Required for Auth:

```dotenv
EXPO_PUBLIC_APP_ENV=development
EXPO_PUBLIC_SUPABASE_URL=https://example.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=public-anon-or-publishable-key
```

`EXPO_PUBLIC_API_BASE_URL` remains optional until the mobile BFF is introduced.
Missing or malformed Supabase values produce a controlled configuration state
instead of a crash. HTTP is accepted only for `localhost`/`127.0.0.1` in
development.

The local ignored `apps/mobile/.env.local` may reuse the web project's public
Supabase URL and anon/publishable key. It must never contain `service_role`.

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

Phase 1.0 adds `expo-secure-store` and
`@react-native-community/netinfo`. The replacement Android Development Build
completed on 4 August 2026 (`d85d314f-147a-425f-9942-edc45a3fe44c`), was
installed on an Android API 36 emulator and connected to Metro successfully.
After applying the final Expo SDK 57 patch releases, CNG generated a clean
Android project and Gradle assembled a second local Development Build with Expo
57.0.10 and React Native 0.86.2. That APK was installed on the same emulator and
passed real Driver login plus encrypted session/event restoration after a cold
restart. APKs remain outside Git. Regenerate the client again whenever native
dependencies or plugins change.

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

## Auth and bootstrap

- Supabase Auth uses one typed client with PKCE, persisted sessions,
  `processLock`, URL detection disabled and foreground-only auto-refresh.
- Tokens are stored only through `expo-secure-store`. Large serialized sessions
  are split into encrypted chunks; no token is written to AsyncStorage,
  SQLite, logs or route parameters.
- TanStack Query holds profile and membership query data in memory only and is
  cleared on logout.
- Profile and active membership reads go directly to Supabase because their DTOs
  are minimal and existing RLS restricts them. Operations, maps, ETA and other
  sensitive aggregate data remain assigned to the future authenticated BFF.
- A saved event ID is only a convenience preference. Membership and role are
  revalidated on every bootstrap.
- When one event is available it is selected automatically. With multiple
  events, a still-valid preference is restored or the selector is shown.
- Multiple roles in one event use the existing web precedence:
  Coordinator, then Driver, then Client.
- Auth refresh and private bootstrap reads start only after connectivity is
  explicitly `online`; offline startup with a stored session never authorizes
  cached private data.
- Upgrade infrastructure currently defaults to supported because no trusted
  minimum-version source exists yet.

Recovery sends a generic response and validates only the configured app scheme
and recovery route. The link can establish a recovery session, but changing the
password is intentionally deferred to the next secure recovery task.

See [MOBILE_AUTH_BOOTSTRAP.md](../../docs/mobile/MOBILE_AUTH_BOOTSTRAP.md) for
the architecture, RLS classification, testing and Supabase Dashboard checklist.

## Deferred Work

There is no open registration, completed password replacement, MFA, business
BFF, Realtime, SQLite, persistent offline cache, push notification, map,
location, tracking, transfer, shift or incident behavior in this phase. The
Driver, Client and Coordinator destinations remain authenticated role shells
until their respective feature phases.

See [MOBILE_APP_ARCHITECTURE.md](../../MOBILE_APP_ARCHITECTURE.md) for the authoritative mobile architecture and phase sequence.
