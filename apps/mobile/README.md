# Veyro Mobile

Expo application for Veyro. The three role trees are operational: the complete
Driver workflow, the complete Client event journey and the deliberately light
Coordinator operations surface. Auth, event isolation, encrypted cache/outbox,
Realtime, maps/ETA and privacy-safe push infrastructure are shared.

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
- `src/features/auth/`: Supabase Auth, recovery and password replacement
- `src/features/event-context/`: profile, memberships and active event
- `src/features/driver/`: Driver Home, transfers, incidents and Realtime
- `src/features/client/`: Client Home, requests, transfer detail and Realtime
- `src/features/coordinator/`: overview, Live Map and operational quick actions
- `src/features/offline/`: SQLCipher cache, outbox reconciliation and conflict UI
- `src/features/location/`: top-level background task, permissions and policy
- `src/features/maps/`: map adapter, route query and external navigation
- `src/features/notifications/`: installation registration and push deep links
- `src/features/network/`: connectivity state
- `src/features/navigation/`: role guards
- `src/features/`: bootstrap and controlled status screens
- `src/config/`: environment and public configuration
- `src/theme/`: system light/dark tokens
- `src/services/`: Supabase singleton, lifecycle, Query Client and safe logger
- `src/storage/`: SecureStore plus the encrypted SQLCipher private database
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

`EXPO_PUBLIC_API_BASE_URL` is optional for Auth-only startup, but is required
for Driver routing and all Client/Coordinator mobile BFF operations.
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
3. Configure APNs and FCM for real-device push delivery.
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
57.0.16 and React Native 0.86.2. That APK was installed on the same emulator and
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
- Profile, active membership and explicitly scoped Driver reads use Supabase
  under RLS. Sensitive commands use authenticated RPCs; route geometry and ETA
  use the authenticated `/api/mobile/v1` BFF so provider credentials remain on
  the server.
- A saved event ID is only a convenience preference. Membership and role are
  revalidated on every bootstrap.
- When one event is available it is selected automatically. With multiple
  events, a still-valid preference is restored or the selector is shown.
- Multiple roles in one event use the existing web precedence:
  Coordinator, then Driver, then Client.
- Auth refresh and private bootstrap reads start only after connectivity is
  explicitly `online`; offline startup with a stored session never authorizes
  cached private data.
- Upgrade infrastructure reads the trusted server-side mobile version policy.
  Empty minimum/latest environment values intentionally produce no block;
  configured semantic versions can recommend or require an update per platform.

Recovery sends a generic response, validates the configured app scheme and
requires a real `PASSWORD_RECOVERY` session before opening reset-password. The
new password is validated and submitted through Supabase Auth; invalid/expired
links fail closed and recovery state is cleared without logging tokens.

See [MOBILE_AUTH_BOOTSTRAP.md](../../docs/mobile/MOBILE_AUTH_BOOTSTRAP.md) for
the architecture, RLS classification, testing and Supabase Dashboard checklist.

## Role operations

The Driver role is implemented end to end in source. Deploy migration
`20260817185745_mobile_driver_operations.sql` before exercising secure location,
state commands and push in a target Supabase project. Detailed references:

- [Driver operations](../../docs/mobile/MOBILE_DRIVER_OPERATIONS.md)
- [Location and tracking](../../docs/mobile/MOBILE_DRIVER_LOCATION.md)
- [Maps and ETA](../../docs/mobile/MOBILE_DRIVER_MAPS.md)
- [Push notifications](../../docs/mobile/MOBILE_PUSH_NOTIFICATIONS.md)
- [Client Mobile](../../docs/mobile/MOBILE_CLIENT.md)
- [Coordinator Mobile](../../docs/mobile/MOBILE_COORDINATOR.md)
- [Offline sync](../../docs/mobile/MOBILE_OFFLINE_SYNC.md)
- [Mobile feature inventory](../../docs/mobile/MOBILE_FEATURES.md)
- [Functional audit](../../docs/mobile/MOBILE_FUNCTIONAL_AUDIT.md)
- [Final test matrix](../../docs/mobile/MOBILE_FINAL_TEST_MATRIX.md)
- [Functional completion report](../../docs/mobile/MOBILE_FUNCTIONAL_COMPLETION.md)
- [Mobile design system](../../docs/mobile/MOBILE_DESIGN_SYSTEM.md)
- [UI/UX implementation and QA](../../docs/mobile/MOBILE_UI_UX.md)

Android API 36 compiles and runs through a local Development Build. iOS config
and export pass, but physical iOS background tracking remains unverified. The
17 August 2026 native smoke covered restored auth/event context, shifts,
foreground tracking, a real current-location upsert, transfer detail and full
lifecycle, incident creation/detail, MapLibre/OpenFreeMap route rendering, ETA,
external-navigation selection and clean end-shift shutdown. Temporary QA rows
were removed afterward. Physical screen-off/background soak, long network loss,
real push delivery and iOS native execution remain external/device validation.
The 24 August 2026 Android API 36 smoke additionally covered Client Home,
Request, paginated transfers, safe detail/live status and Profile; Coordinator
Overview, Live Map, selected Driver route/ETA, transfers, attention actions,
incidents and Drivers; logout/login isolation; and a Driver regression with
restored shift, active tracking, a real current-location upsert and service-map
route/ETA. The Client and Coordinator flows and encrypted offline cache/outbox
are therefore implemented and natively exercised. A prolonged three-device
cross-role journey, MFA, real APNs/FCM delivery and store publication remain
validation/release work rather than application features.

The 31 August 2026 UI pass retains the functional architecture and consolidates
light/dark tokens, role headers/tabs, forms, status badges and map controls.
The continuation keeps critical lifecycle actions in transfer detail and does not
extend Home's operational commands. The QA document above separates actual native
screenshots, read-only regression, automated fixtures and external device tests.

Official patch alignment now uses Expo 57.0.18 and React Native 0.86.3. Expo Doctor
passes 20/20; Android/iOS exports and the regenerated local Android build pass.
`pnpm audit` reports zero vulnerabilities, including the earlier `image-size`
advisories. No transitive override or web dependency change was required.
After restoring local iCloud availability, the final checks passed: 266 Vitest
tests and 147 mobile Jest tests, typecheck, lint and Next Webpack build. The
patched Android client launched through Metro and all three roles passed focused
read-only visual/regression QA. Publication still requires protected PR checks.
See the QA document for evidence and physical-device limitations; keep the
checkout downloaded if Documents is managed by iCloud.

The 24 August functional-completion smoke also verified all three role trees
against the local BFF and development Supabase project. A Driver force-stop
revealed that an Expo task can remain registered after Android has stopped its
native updates. Tracking state now uses
`Location.hasStartedLocationUpdatesAsync`, and the regression was verified by
restarting the app, receiving a simulated GPS point, observing one secure
current-row upsert and then ending the shift without deleting that point.

See [MOBILE_APP_ARCHITECTURE.md](../../MOBILE_APP_ARCHITECTURE.md) for the authoritative mobile architecture and phase sequence.
