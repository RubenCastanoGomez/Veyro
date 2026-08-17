# Mobile Auth and Bootstrap

## Scope

Veyro Mobile Phase 1.0 implements Supabase Auth, encrypted session persistence,
profile and event membership loading, active event selection and role-based
Expo Router guards. Phase 2 completes password replacement and layers Driver
operations on top without weakening these boundaries.

## Runtime architecture

The provider order is:

1. Safe Area and mobile theme.
2. Shared i18n.
3. Network connectivity.
4. in-memory TanStack Query.
5. Auth Provider.
6. Event Provider.
7. minimum-version provider.
8. Expo Router.

Auth is never stored in React Query. Profile and memberships are remote query
state. The active event ID is a convenience preference, not authorization.

## Supabase client

`apps/mobile/src/services/supabase/client.ts` creates one lazy typed singleton.
It uses:

- `@supabase/supabase-js`;
- `processLock`;
- PKCE;
- `persistSession: true`;
- `autoRefreshToken: true`;
- `detectSessionInUrl: false`;
- `expo-secure-store`;
- foreground/background auto-refresh lifecycle, gated by confirmed online
  connectivity.

Only `EXPO_PUBLIC_SUPABASE_URL` and an anon/publishable key are accepted. A
`service_role` key must never be present in the app bundle.

The client supports HTTPS endpoints. HTTP is accepted only for localhost during
development so a local Supabase stack can be used safely.

## Secure session storage

The Supabase session uses the key `veyro.auth.session.v1`. SecureStore values
are split into 1,800-character encrypted, generation-specific chunks with a
small versioned manifest. A replacement generation is committed only after all
of its chunks have been written, so a failed token rotation retains the last
valid session. The adapter supports up to 32 chunks and fails closed if the
manifest or any chunk is corrupt.

The adapter handles missing values, read/write/remove failures, stale chunks
and logout. Tokens are not copied to AsyncStorage, SQLite, files, logs, query
cache or route parameters.

Adding `expo-secure-store` changes native configuration. A new Development
Build is required whenever its native version or plugin configuration changes.

## Auth Provider

The Auth Provider exposes session, user, status, sign-in, sign-out, recovery
request and refresh. It:

- restores the local session once;
- subscribes once to `onAuthStateChange`;
- performs no awaited database work inside that callback;
- refreshes on foreground only when connectivity is confirmed online and stops
  refresh in background;
- maps provider errors to safe UI codes;
- clears Query cache and encrypted Auth state on logout;
- falls back to local sign-out when remote revocation cannot be reached.

Passwords, sessions, JWTs, OTPs, recovery tokens, Authorization headers and
emails are redacted by the mobile logger.

## Recovery links

The request response is intentionally generic to prevent user enumeration.
Recovery callbacks accept only the current app scheme and `recovery` route.
Both PKCE `code` callbacks and the legacy token callback are parsed without
logging their values.

A valid callback establishes a `PASSWORD_RECOVERY` session and routes to the
reset-password screen. Manual navigation is rejected. The form validates the
new password and confirmation, calls `updateUser({ password })`, signs out the
recovery session and replaces the route. Invalid and expired callbacks fail
closed. Query parameters and recovery state are removed; tokens and passwords
are never logged.

Expected schemes:

| Environment | Scheme          | Recovery callback          |
| ----------- | --------------- | -------------------------- |
| development | `veyro-dev`     | `veyro-dev://recovery`     |
| staging     | `veyro-staging` | `veyro-staging://recovery` |
| production  | `veyro`         | `veyro://recovery`         |

## Profile, memberships and RLS

Phase 1.0 uses direct Supabase reads only for data already protected by current
RLS and safe minimal DTOs:

| Read         | Selected fields                                          | Security boundary                                            |
| ------------ | -------------------------------------------------------- | ------------------------------------------------------------ |
| Profile      | `id`, `full_name`                                        | own profile RLS                                              |
| Membership   | `id`, `event_id`, `user_id`, `role`, `status`            | own active memberships, plus existing coordinator visibility |
| Event        | `id`, `organization_id`, `name`, dates, timezone, status | active membership RLS                                        |
| Organization | `id`, `name`                                             | active event membership RLS                                  |

There is no `preferred_language` or avatar field in the current `profiles`
schema. The mobile DTO returns `null` for both. Locale therefore falls back to
the device language and then English.

No mobile policy, migration, permissive grant or service-role path was added.
Remote development smoke tests confirmed profile, membership and active event
reads for Coordinator, Driver and Client accounts without RLS errors.

The future BFF remains mandatory for combined or sensitive operations,
aggregates, capabilities, ETA/routing, driver locations, maps, assignment,
transfers and anything needing extra rate limiting or hidden internal fields.

## Event selection

Only active memberships whose event is also active are offered. The selector:

- auto-enters a single event;
- restores a saved event ID only if it is still authorized;
- clears an invalid or revoked preference;
- never stores the role as authority;
- bypasses the query stale window when authorization is explicitly refreshed;
- invalidates event-scoped in-memory queries when selection changes.

When several roles exist in the same event, Veyro uses the same deterministic
precedence as the web: Coordinator, Driver, Client.

## Bootstrap states

The deterministic states are:

- `initializing`;
- `missing_configuration`;
- `unauthenticated`;
- `loading_profile`;
- `loading_memberships`;
- `selecting_event`;
- `ready`;
- `offline`;
- `unauthorized`;
- `upgrade_required`;
- `error`.

Private role trees are never rendered until session, membership and selected
role are ready. A manual deep link cannot bypass the role guard. Offline startup
with a stored session shows the offline state and does not expose cached private
data. While connectivity is `unknown` or `offline`, neither Auth refresh nor
profile/membership reads are started, avoiding raw network errors and stale-data
authorization.

The minimum-version provider currently returns supported because no trusted
remote source exists. It is infrastructure only and is not an active production
version gate.

## Logout

Logout attempts remote Supabase sign-out and always performs local cleanup:

- encrypted Auth session;
- profile;
- memberships;
- active event preference;
- in-flight and cached private queries;
- route context.

Theme and general language preference are not deleted.

## Testing

From the repository root:

```bash
pnpm install --frozen-lockfile
pnpm typecheck
pnpm test
pnpm lint
pnpm format
pnpm mobile:doctor
pnpm mobile:config
pnpm --filter @veyro/mobile export:android
pnpm build
pnpm secrets:check
```

Mobile Jest tests use controlled Supabase mocks and no production network.
They cover configuration, client options, encrypted storage, lifecycle, Auth
Provider, login, recovery, bootstrap decisions, event context, guards,
connectivity, contracts and safe logging.

The separate development smoke test uses the documented demo accounts only,
prints no token/key/email/password and performs read-only RLS checks before
local sign-out.

## Supabase Dashboard checklist

These actions are manual and must not be reported complete until verified in
the target project:

1. Auth > URL Configuration: allow the environment-specific recovery callback
   or wildcard scheme (`veyro-dev://**`, `veyro-staging://**`, `veyro://**`).
2. Verify recovery email templates preserve the redirect URL.
3. Verify SMTP sender and delivery in development/staging.
4. Enable leaked-password protection and review password policy. The Supabase
   security advisor still reported it disabled on 17 August 2026, so this
   remains a dashboard action rather than a completed code change.
5. Review CAPTCHA/rate limits for public Auth endpoints before production.
6. Plan MFA separately; Phase 1.0 does not claim MFA support.
7. Keep mobile clients on anon/publishable keys only.

Native apps do not need browser CORS for direct Supabase calls. Future web BFF
routes still require normal authentication, event authorization and rate
limiting.

## Current limitations

- Recovery password replacement is implemented; real mailbox delivery and
  expiry behavior still require environment-level validation.
- There is no persistent private-data cache or offline authorization.
- Required-upgrade enforcement has no remote source and defaults to supported.
- Event timezone is loaded but no business date calculation is implemented.
- iOS native smoke testing remains dependent on Apple Developer provisioning.
- Android Development Build
  `d85d314f-147a-425f-9942-edc45a3fe44c` includes the native Auth dependencies
  and passed the full emulator smoke test. A clean local CNG/Gradle rebuild with
  Expo 57.0.14 and React Native 0.86.2 also passed real Driver login and
  encrypted session/event restoration. The 17 August 2026 Driver closeout
  reconfirmed restoration after app reinstall/restart. iOS remains pending
  Apple provisioning.

## Next phase

Driver operations are documented in `MOBILE_DRIVER_OPERATIONS.md`. The next
product phase is the Client mobile experience, followed by the simplified
Coordinator tree and physical-device hardening.
