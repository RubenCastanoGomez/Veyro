# Veyro MVP

Veyro is an event mobility coordination platform for managing transfers,
drivers, clients, vehicles, locations, and live operations inside event-specific
contexts.

**Current status:** MVP feature-complete and ready for final manual QA. This is
not a production-readiness declaration; deployment, real-device workflows,
email deliverability, provider quotas, and security operations still require
environment-specific sign-off.

## Main Features

- Event-scoped roles and event selection after login.
- Supabase Auth registration, verification/recovery callbacks, driver
  invitations, and client join links.
- Coordinator dashboards for drivers, vehicles, locations, transfers, alerts,
  incidents, metrics, and Live Map.
- Address autocomplete, normalized geocoding, reverse-geocoding hints, and
  draggable operational markers.
- One current `driver_locations` row per event/driver through upsert.
- Recorded driver work sessions with idempotent start/end, worked-hour metrics,
  and off-shift exclusion from live availability.
- Automatic transfer assignment with capacity, schedule, location freshness,
  airport buffers, TomTom traffic-aware routing, fallback, and explanations.
- Coordinator rejection of unresolved transfers with durable client state and
  transactional notification attempt.
- Shared transfer service notes: clients add instructions when requesting,
  coordinators can maintain them, and assigned drivers receive them read-only.
- Safe client nearby-driver aggregate, assigned-driver ETA, and pickup-arrival
  notification.
- English/Spanish UI, light/dark themes, responsive role surfaces, and shared
  map gesture behavior.

See [FEATURE_OVERVIEW.md](./FEATURE_OVERVIEW.md) for the complete product and
role description.

## Roles

- **Coordinator:** configures and supervises one active event, manages
  operational resources, resolves exceptions, and oversees live activity.
- **Driver:** manages shift/location, assigned services, pickup arrival,
  lifecycle actions, and incidents.
- **Client:** requests and follows only their own transfers, including safe
  availability, ETA, rejection, and driver-ready states.

Authorization is based on active `event_memberships`, not only a global profile
role. Server validation and RLS enforce event and ownership boundaries.

## Stack

- Next.js App Router and React
- TypeScript
- Supabase Auth, PostgreSQL, RLS, and Realtime
- Tailwind CSS and React Hook Form
- Zod validation
- Vitest
- Open web map tiles
- Photon development geocoding, private Nominatim/Google provider options
- TomTom Routing API with explicit Haversine fallback option
- Adapter-based transactional email with Gmail SMTP pilot support

## Local Setup

Requirements:

- Node.js 24+
- pnpm 11+
- Supabase project for integrated workflows

```bash
pnpm install
cp .env.example .env.local
```

Configure `.env.local` without committing it. At minimum, integrated testing
needs the Supabase public URL/anon key; server workflows and demo seed need the
service-role key. Provider-dependent flows need their corresponding server-only
configuration.

```env
NEXT_PUBLIC_APP_URL=http://localhost:3000
APP_BASE_URL=http://localhost:3000
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

NEXT_PUBLIC_MAP_TILE_PROVIDER=open
GEOCODING_PROVIDER=photon
GEOCODING_API_KEY=
GEOCODING_NOMINATIM_URL=

ROUTING_PROVIDER=tomtom
ROUTING_FALLBACK_PROVIDER=none
TOMTOM_ROUTING_API_KEY=
TOMTOM_ROUTING_API_URL=https://api.tomtom.com/routing/1
ROUTING_AVERAGE_SPEED_KMH=35
ROUTING_URBAN_FACTOR=1.25
CLIENT_NEARBY_DRIVER_RADIUS_KM=0.05

EMAIL_PROVIDER=none
EMAIL_FROM_NAME=Veyro
EMAIL_FROM_ADDRESS=
EMAIL_REPLY_TO=
GMAIL_SMTP_USER=
GMAIL_SMTP_APP_PASSWORD=
```

Use [.env.example](./.env.example) and [DEPLOYMENT.md](./DEPLOYMENT.md) for the
complete variable list and provider guidance. Never use `NEXT_PUBLIC_` for
service-role, routing, geocoding-secret, or SMTP credentials.

Apply all migrations in `supabase/migrations/` in filename order, then start:

```bash
pnpm dev
```

Open:

```text
http://localhost:3000/login
```

For another device on the same Wi-Fi, start Next on a reachable network
interface and use `http://<LOCAL_IP>:3000/login`. Do not document a fixed IP.

## Scripts

```bash
pnpm dev
pnpm seed:demo
pnpm email:verify
pnpm email:test --to test@example.com
pnpm routing:verify
pnpm test
pnpm typecheck
pnpm lint
pnpm format
pnpm build
```

Full release-candidate validation:

```bash
CI=true pnpm exec vitest run
CI=true pnpm exec tsc --noEmit
CI=true pnpm exec eslint . --max-warnings=0
CI=true pnpm exec prettier --check .
CI=true pnpm exec next build --webpack
```

`routing:verify` deliberately calls the configured provider and is not run by
CI. Automated routing tests use mocks and never call TomTom.

## Demo Data

`pnpm seed:demo` is intended only for the configured local/demo Supabase
project. It is idempotent and creates event-context, invitation, driver,
vehicle, shift-history, location, transfer, incident, assignment, and exception
scenarios.

Demo users:

| Role/case           | Email                          |
| ------------------- | ------------------------------ |
| Coordinator         | `coordinator@veyro-demo.local` |
| Client              | `client1@veyro-demo.local`     |
| Driver              | `driver01@veyro-demo.local`    |
| Multi-event         | `multi@veyro-demo.local`       |
| No event            | `noevent@veyro-demo.local`     |
| Disabled membership | `disabled@veyro-demo.local`    |

The documented demo password is `Demo1234!`. These accounts are demo-only and
must not be created in production.

## Final QA

[FINAL_TEST_PLAN.md](./FINAL_TEST_PLAN.md) is the authoritative manual QA
matrix. Its rows intentionally start as `Pending`; update them only after
executing the workflow on the named environment/device. Automated validation,
manual workflow QA, real email delivery, and provider smoke tests are separate
forms of evidence.

See [TESTING.md](./TESTING.md) for commands, TomTom checks, Supabase queries,
and execution rules.

## Documentation

- [FEATURE_OVERVIEW.md](./FEATURE_OVERVIEW.md): complete product/feature scope.
- [FINAL_TEST_PLAN.md](./FINAL_TEST_PLAN.md): final manual QA matrix.
- [TESTING.md](./TESTING.md): automated and integrated test instructions.
- [MVP_CHECKLIST.md](./MVP_CHECKLIST.md): completion, QA, limits, and exclusions.
- [ROADMAP.md](./ROADMAP.md): completed MVP, final QA, and next versions.
- [ARCHITECTURE.md](./ARCHITECTURE.md): application layers and boundaries.
- [DATABASE.md](./DATABASE.md): schema, constraints, migrations, and RLS model.
- [DEPLOYMENT.md](./DEPLOYMENT.md): environment, Supabase, provider, and deploy setup.
- [ASSIGNMENT_ENGINE.md](./ASSIGNMENT_ENGINE.md): assignment and routing logic.
- [GEOCODING.md](./GEOCODING.md): providers and geocoding security.
- [LOCATION_MANAGEMENT.md](./LOCATION_MANAGEMENT.md): location creation/editing.
- [AUTHENTICATION.md](./AUTHENTICATION.md): identity and callback flows.
- [INVITATION_SYSTEM.md](./INVITATION_SYSTEM.md): invitations and join links.
- [EMAIL_DELIVERY.md](./EMAIL_DELIVERY.md): transactional email adapter.
- [SUPABASE_AUTH_EMAIL_SETUP.md](./SUPABASE_AUTH_EMAIL_SETUP.md): Auth SMTP/templates.
- [LIVE_MAP.md](./LIVE_MAP.md): map operations and privacy.
- [INTERNATIONALIZATION.md](./INTERNATIONALIZATION.md): English/Spanish behavior.
- [RESPONSIVE_GUIDELINES.md](./RESPONSIVE_GUIDELINES.md): viewport expectations.
- [AUTH_SECURITY.md](./AUTH_SECURITY.md): auth/token hardening.
- [SECURITY.md](./SECURITY.md): vulnerability reporting and security policy.
- [SEC-001 security audit](./docs/security/SECURITY_AUDIT.md): findings,
  implemented controls, residual risk, and deployment verification.

## MVP Boundary

The MVP includes the complete web workflow from event access and resource setup
through transfer assignment, live operation, pickup arrival, completion, and
exception handling. Native mobile apps, CarPlay/Android Auto, payments/billing,
live flight APIs, historical route retention, advanced optimization/analytics,
push/WhatsApp notifications, and final production domain/email infrastructure
are explicitly deferred.

The next step is to execute every applicable row in
[FINAL_TEST_PLAN.md](./FINAL_TEST_PLAN.md) on desktop, tablet, and mobile before
declaring the deployed platform fully validated.
