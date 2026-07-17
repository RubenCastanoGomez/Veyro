# DEPLOYMENT

## Supabase

1. Create a Supabase project.
2. Copy the project URL without `/rest/v1`.
3. Copy the anon public key.
4. Copy the service role key only for local admin scripts or Vercel server env.
5. Apply migrations in order:

```txt
supabase/migrations/20260629120000_initial_schema.sql
supabase/migrations/20260629153000_driver_transfer_lifecycle.sql
supabase/migrations/20260630110000_transfer_capacity_flight_standby.sql
supabase/migrations/20260702090000_event_context_memberships.sql
supabase/migrations/20260702110000_auth_invitations_access_links.sql
supabase/migrations/20260702130000_auth_phase_hardening.sql
supabase/migrations/20260703110000_location_geocoding_metadata.sql
supabase/migrations/20260714150000_driver_current_locations.sql
supabase/migrations/20260714170000_intelligent_transfer_assignment.sql
supabase/migrations/20260716100000_add_rejected_transfer_status.sql
supabase/migrations/20260716101000_transfer_rejection_workflow.sql
supabase/migrations/20260716140000_client_transfer_live_status.sql
```

The two rejection migrations must both be applied in order. The first commits
the PostgreSQL enum values; the second adds metadata, RLS hardening, and the
atomic coordinator-only rejection RPC.

6. In Supabase Auth, enable email/password sign-in, email confirmation, and password recovery.
7. In Supabase Auth, enable Custom SMTP and copy the Veyro email templates from `supabase/email-templates/`. See [SUPABASE_AUTH_EMAIL_SETUP.md](./SUPABASE_AUTH_EMAIL_SETUP.md).
8. Configure Auth redirect URLs for local and deployed environments:

```txt
http://localhost:3000/auth/callback
http://localhost:3000/**
https://your-domain.com/auth/callback
https://your-domain.com/**
```

For local development, Supabase Auth should use:

```txt
Site URL: http://localhost:3000
Redirect URLs:
http://localhost:3000/auth/callback
http://localhost:3000/**
```

For production, set the same values with the deployed domain. Do not hardcode a production domain in code; use `NEXT_PUBLIC_APP_URL` and `APP_BASE_URL`.

8. Run the demo seed when needed:

```bash
pnpm seed:demo
```

## Local Env

Create `.env.local`:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
NEXT_PUBLIC_APP_URL=http://localhost:3000
APP_BASE_URL=http://localhost:3000
CLIENT_NEARBY_DRIVER_RADIUS_KM=0.05
NEXT_PUBLIC_MAP_TILE_PROVIDER=open
NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=
GEOCODING_PROVIDER=photon
GEOCODING_API_KEY=
GEOCODING_NOMINATIM_URL=
GEOCODING_USER_AGENT=Veyro/0.1
GEOCODING_CONTACT_EMAIL=
ROUTING_PROVIDER=tomtom
ROUTING_FALLBACK_PROVIDER=none
TOMTOM_ROUTING_API_KEY=
TOMTOM_ROUTING_API_URL=https://api.tomtom.com/routing/1
ROUTING_AVERAGE_SPEED_KMH=35
ROUTING_URBAN_FACTOR=1.25
EMAIL_PROVIDER=none
EMAIL_FROM=
EMAIL_FROM_NAME=Veyro
EMAIL_FROM_ADDRESS=
EMAIL_REPLY_TO=
GMAIL_SMTP_USER=
GMAIL_SMTP_APP_PASSWORD=
RESEND_API_KEY=
```

The service role key must never be exposed in client-side code.

`CLIENT_NEARBY_DRIVER_RADIUS_KM` controls the aggregate nearby-driver count
shown to clients. The default `0.05` is 50 metres. The calculation runs on the
server with Haversine distance; it never grants clients access to
`driver_locations`. Assigned-driver ETA uses the configured RoutingProvider and
TomTom traffic data when available.

After applying migrations, verify that current driver locations contain no
duplicates:

```sql
select event_id, driver_id, count(*)
from public.driver_locations
group by event_id, driver_id
having count(*) > 1;
```

The query must return zero rows. Location sharing then upserts on
`event_id,driver_id`; Realtime must be enabled for `driver_locations` so the
initial `INSERT` and later `UPDATE` events refresh coordinator screens.

`EMAIL_PROVIDER=none` is valid for local/demo operation. Driver invitations and client access links are created, but the coordinator receives a copyable link instead of Veyro pretending an email was sent.

For Resend:

```bash
EMAIL_PROVIDER=resend
EMAIL_FROM="Veyro <noreply@example.com>"
EMAIL_REPLY_TO=support@example.com
RESEND_API_KEY=...
```

For Gmail SMTP pilots:

```bash
EMAIL_PROVIDER=gmail
EMAIL_FROM_NAME=Veyro
EMAIL_FROM_ADDRESS=your-account@gmail.com
EMAIL_REPLY_TO=your-account@gmail.com
GMAIL_SMTP_USER=your-account@gmail.com
GMAIL_SMTP_APP_PASSWORD=...
```

Gmail uses `smtp.gmail.com:465` with TLS. Use a Google app password, not the normal mailbox password. Verify with `pnpm email:verify` and send one local test with `pnpm email:test --to you@example.com`.

For free, low-volume local address search and reverse geocoding:

```bash
GEOCODING_PROVIDER=photon
GEOCODING_API_KEY=
```

Photon is designed for search-as-you-type, requires no key, and is suitable for
development. Its public instance is a best-effort demo service: keep Veyro's
debounce, request limits and cache enabled, and do not depend on it for a paid
pilot.

For a paid pilot using Google:

```bash
GEOCODING_PROVIDER=google
GEOCODING_API_KEY=...
```

The geocoding key is server-only. Do not expose it as `NEXT_PUBLIC_*`.

For a private or self-hosted Nominatim deployment:

```bash
GEOCODING_PROVIDER=nominatim
GEOCODING_NOMINATIM_URL=https://nominatim.example.com
GEOCODING_USER_AGENT=Veyro/1.0
GEOCODING_CONTACT_EMAIL=operations@example.com
```

Do not point Veyro's autocomplete at the public
`nominatim.openstreetmap.org` service. Its usage policy forbids autocomplete and
sets an absolute one-request-per-second limit for the whole application. A
self-hosted endpoint can use the included Nominatim adapter, identifiable
User-Agent, contact information, cache and normalized response contract.

For local testing without any provider, use `GEOCODING_PROVIDER=disabled`; the
form shows a controlled search error and does not save invalid coordinates.

For traffic-aware road routing in the assignment engine:

```bash
ROUTING_PROVIDER=tomtom
ROUTING_FALLBACK_PROVIDER=none
TOMTOM_ROUTING_API_KEY=your-server-side-tomtom-key
TOMTOM_ROUTING_API_URL=https://api.tomtom.com/routing/1
```

Create the key in the TomTom Developer Portal. The free plan is suitable for a
low-volume pilot and does not require a credit card, but its request allowance
and rate limits must be monitored. Keep the key server-only and never prefix it
with `NEXT_PUBLIC_`. If TomTom is unavailable or the quota is exhausted, the
transfer remains in `needs_attention` instead of receiving an unreliable
automatic assignment.

For offline development, set `ROUTING_PROVIDER=haversine` and use
`ROUTING_AVERAGE_SPEED_KMH` plus `ROUTING_URBAN_FACTOR`. To retain TomTom as the
primary provider while tolerating provider outages, explicitly set
`ROUTING_FALLBACK_PROVIDER=haversine`. The fallback persists low confidence and
its reason, does not know roads or traffic, and must not be treated as a live
ETA. Keep the fallback set to `none` when an approximate automatic assignment
is not operationally acceptable.

Verify connectivity without sending a transfer or revealing the key:

```bash
pnpm routing:verify
```

## Vercel

1. Create a Vercel project from this repository.
2. Add environment variables:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `NEXT_PUBLIC_APP_URL`
   - `APP_BASE_URL`
   - `NEXT_PUBLIC_MAP_TILE_PROVIDER`
   - `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`
   - `GEOCODING_PROVIDER`
   - `GEOCODING_API_KEY`
   - `GEOCODING_NOMINATIM_URL`
   - `GEOCODING_USER_AGENT`
   - `GEOCODING_CONTACT_EMAIL`
   - `CLIENT_NEARBY_DRIVER_RADIUS_KM`
   - `ROUTING_PROVIDER`
   - `ROUTING_FALLBACK_PROVIDER`
   - `TOMTOM_ROUTING_API_KEY`
   - `TOMTOM_ROUTING_API_URL`
   - `ROUTING_AVERAGE_SPEED_KMH`
   - `ROUTING_URBAN_FACTOR`
   - `EMAIL_PROVIDER`
   - `EMAIL_FROM`
   - `EMAIL_FROM_NAME`
   - `EMAIL_FROM_ADDRESS`
   - `EMAIL_REPLY_TO`
   - `GMAIL_SMTP_USER`
   - `GMAIL_SMTP_APP_PASSWORD`
   - `RESEND_API_KEY`
3. Build command:

```bash
pnpm build
```

In restricted sandbox environments where Turbopack cannot bind its internal
worker port, use the official webpack build flag for verification without
changing production configuration:

```bash
CI=true ./node_modules/.bin/next build --webpack
```

4. Install command:

```bash
pnpm install
```

5. Framework preset: Next.js.

## Production Smoke Test

1. Open the deployed URL.
2. Log in as coordinator.
3. Confirm coordinator pages load without RLS errors.
4. Confirm `/select-event` resolves zero, one, and multiple active event memberships correctly.
5. Create or seed demo data.
6. Invite a driver from `/coordinator/drivers` and confirm the pending invitation appears.
7. If `EMAIL_PROVIDER=none`, open the generated copyable link manually and accept it with the matching email.
8. Regenerate the client access link from the coordinator dashboard and confirm `/join/[token]` grants client event access only after login/register.
9. Open a driver session in another browser.
10. Report an incident and confirm `/coordinator/incidents` refreshes.
11. Create a client transfer and confirm it is automatically assigned or marked `needs_attention` with an explanation.
12. Create and edit a location by selecting an address, dragging the marker, and confirming the saved coordinates persist.
13. Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, and `pnpm build` before tagging a release.
14. Execute every applicable row in [FINAL_TEST_PLAN.md](./FINAL_TEST_PLAN.md)
    on the target desktop, tablet, and mobile environments.

The application may be described as MVP feature-complete before this smoke
test, but it must not be described as production-ready until provider,
deliverability, DNS, backup/rollback, monitoring, and security operations have
also been validated.

## Auth Phase Final Verification

- Registration, login, email verification callback, forgot password, reset password, driver invitations, invitation resend/revoke/expiry, and client join links are implemented.
- `/auth/callback` supports both Supabase PKCE `code` callbacks and `token_hash + type` email-template callbacks.
- Token-bearing pages are `noindex`.
- Open redirects are blocked by `safeRedirectPath`.
- Driver invitations rotate token hashes on resend and revoke.
- Client join-link regeneration revokes prior active links.
- Webpack production build is the verified fallback in sandboxed environments where Turbopack cannot bind its internal worker port.

## Map Provider

The MVP uses open web tiles by default and does not require a private map key.

If adding Google Maps later:

```bash
NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=
```

Restrict public keys by deployment domain and enabled APIs.
