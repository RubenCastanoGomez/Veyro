# Veyro Mobile Development Build

Reproducible checklist for generating and running the Veyro Mobile native
development client. This process builds the technical shell only; it does not
connect authentication, Supabase data or business features.

## Project identity

- EAS project: `@rubencastano/veyro-mobile`
- Expo slug: `veyro-mobile`
- Development name: `Veyro Dev`
- Android package: `com.veyro.app.dev`
- iOS bundle identifier: `com.veyro.app.dev`
- Build profile: `development`
- Distribution: internal
- Update channel: `development`

The EAS project ID and Updates URL are public project metadata in
`apps/mobile/app.config.ts`. Android signing material is managed remotely by
EAS and must never be downloaded into or committed to this repository.

## Clean-clone checklist

From the repository root:

```bash
pnpm install --frozen-lockfile
pnpm typecheck
pnpm test
pnpm lint
pnpm exec prettier --check .
pnpm mobile:doctor
pnpm mobile:config
pnpm --filter @veyro/mobile export:android
pnpm secrets:check
pnpm exec next build --webpack
```

Then confirm the EAS link:

```bash
cd apps/mobile
pnpm dlx eas-cli@21.0.3 whoami
pnpm dlx eas-cli@21.0.3 project:info
pnpm dlx eas-cli@21.0.3 config \
  --platform android \
  --profile development \
  --non-interactive
```

The output must identify `@rubencastano/veyro-mobile`, package
`com.veyro.app.dev`, profile `development` and `developmentClient: true`. Do
not run `eas init` or create another project.

## Public environment

Copy `apps/mobile/.env.example` to an ignored local environment file only when
service configuration is needed:

```dotenv
VEYRO_APP_ENV=development
EXPO_PUBLIC_APP_ENV=development
EXPO_PUBLIC_API_BASE_URL=
EXPO_PUBLIC_SUPABASE_URL=
EXPO_PUBLIC_SUPABASE_ANON_KEY=
```

Every `EXPO_PUBLIC_*` value is embedded in the application and is not secret.
The technical shell starts with empty service values and displays a controlled
configuration-incomplete state.

Never add a Supabase service role, Apple or Google credentials, signing
material, private map keys, APNs secrets, FCM service accounts, passwords or
personal tokens.

## Build Android

From `apps/mobile`:

```bash
pnpm dlx eas-cli@21.0.3 build \
  --platform android \
  --profile development
```

The first run may ask EAS to generate an Android keystore. Accept the official
remote credential flow; do not invent or manually commit keystore values.

This profile produces an internally distributed Development Client APK. It
does not publish anything to Google Play.

## Install Android

### Physical device

1. Open the EAS build page or installation URL on the Android device.
2. Download the APK.
3. Allow installation from the browser or file manager when Android asks.
4. Install and open **Veyro Dev**.
5. Remove the temporary install permission afterward if desired.

### Emulator

Start an Android emulator, download the APK outside the repository and either
drag it onto the emulator window or run:

```bash
adb install -r /absolute/path/to/veyro-development.apk
```

The APK must not be copied into Git or uploaded to GitHub.

## Start Metro

From the repository root:

```bash
pnpm mobile:start:dev-client
```

Open the installed Veyro Dev client and select the development server. The
computer and physical device should normally share the same local network.
Firewalls must allow the Metro port.

If LAN discovery is unavailable, use Expo's tunnel mode:

```bash
pnpm --filter @veyro/mobile exec expo start --dev-client --tunnel
```

A Development Build contains Veyro's native runtime and `expo-dev-client`.
Expo Go is not the supported primary environment because later phases require
controlled native modules.

## Shell smoke test

After the APK is installed and Metro is connected, verify:

- bootstrap loads without a blank screen;
- incomplete service configuration is shown without a crash;
- login and recovery shells open;
- event selection shell opens;
- Driver, Client and Coordinator shells open;
- Unauthorized, Offline and Upgrade Required screens open;
- back navigation returns to bootstrap;
- app restart and Metro reconnection work;
- icon, splash, safe area, portrait orientation and system light/dark theme
  render correctly;
- no serious Metro, package-resolution or native warnings appear.

Fast Refresh must be checked with a harmless local text/style change that is
not committed.

## Troubleshooting

- **Development client cannot find Metro:** confirm the same Wi-Fi, firewall
  access and Metro port; retry with tunnel mode.
- **Expo Go compatibility message:** open **Veyro Dev**, not Expo Go.
- **Package resolution failure:** reinstall from the repository root with the
  frozen lockfile; do not copy shared packages into the app.
- **Native dependency changed:** generate a new Development Build. An OTA
  update cannot change the native runtime.
- **Updates/channel warning:** keep `expo-updates`, `runtimeVersion`, the
  project Updates URL and EAS channel aligned.
- **Build credentials:** manage them through EAS Credentials; never store them
  in `.env` or Git.

## iOS

The development identity remains `com.veyro.app.dev`. An iOS Development Build
should only be requested after the Apple Developer team is available, the
required device is registered when applicable, and EAS can create or reuse the
certificate and provisioning profile. No alternative bundle identifier should
be introduced to bypass those requirements.

Required human setup:

1. Confirm active Apple Developer Program membership and team access.
2. Register the test device through the EAS device flow when using internal
   device distribution.
3. Run `eas build --platform ios --profile development`.
4. Let EAS manage certificates and provisioning profiles.
5. Install through the EAS internal distribution link.

Store submission, APNs, FCM and production credentials are outside this phase.

## First build record

The first remote build completed on 23 July 2026:

| Field             | Result                                                                                                                                |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Status            | `FINISHED`                                                                                                                            |
| Build page        | [Android Development Build](https://expo.dev/accounts/rubencastano/projects/veyro-mobile/builds/4f06bc17-2630-4988-8bb8-76da10fffec5) |
| Build ID          | `4f06bc17-2630-4988-8bb8-76da10fffec5`                                                                                                |
| Platform          | Android                                                                                                                               |
| Profile/channel   | `development` / `development`                                                                                                         |
| Distribution      | Internal                                                                                                                              |
| App/build version | `0.1.0` / `1`                                                                                                                         |
| SDK               | Expo `57.0.0`                                                                                                                         |
| Runtime version   | `3574f6b5dfc6ba69891171d6dc5294044f5ca26f`                                                                                            |
| EAS CLI           | `21.0.3`                                                                                                                              |
| Source metadata   | `f40a465` plus the Phase 0.3 working-tree configuration uploaded by EAS                                                               |
| Created           | `2026-07-23T11:00:17Z`                                                                                                                |
| Completed         | `2026-07-23T11:33:42Z`                                                                                                                |
| Artifact          | APK, 257 MB, verified as a valid ZIP archive                                                                                          |
| APK SHA-256       | `df3b9e5e7b1483a7490167fcd8133cec1506148e0c57769b0448e6619f57fd66`                                                                    |

The downloaded APK was checked outside the repository. It contains React Native
libraries for `arm64-v8a`, `armeabi-v7a`, `x86` and `x86_64`, so the artifact
supports physical Android devices and compatible emulators. The APK was not
added to Git or uploaded to GitHub.

Metro was started in Development Client mode and responded successfully on its
local status endpoint. On 29 July 2026, the validated APK was installed through
`adb` on an Android API 36 emulator. The Development Client connected to Metro,
loaded the Expo Router bundle and exposed Fast Refresh as enabled. Bootstrap,
login, recovery, event selection, Driver, Client, Coordinator, Unauthorized,
Offline and Upgrade Required rendered without crashes. Deep linking, Back
navigation, app restart with Metro reconnection and system light/dark themes
also passed. Physical-device behavior remains a separate validation.

iOS was not requested. This Mac currently has only the Xcode Command Line Tools
selected, not a complete Xcode toolchain, and Apple Developer credentials and a
registered test device were not confirmed.
