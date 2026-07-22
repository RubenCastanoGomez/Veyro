# Veyro MVP Feature Overview

## Product Overview

Veyro is an event mobility coordination platform for managing transfers,
drivers, clients, locations, vehicles, and live operations inside an active
event context. The MVP is a web application with separate coordinator, driver,
and client experiences backed by Supabase Auth, PostgreSQL, Row Level Security
(RLS), and Realtime.

The product is **MVP feature-complete and ready for final manual QA**. This does
not mean production-ready: deployment, real-device validation, deliverability,
DNS, and external provider quotas still require an environment-specific review.

## Roles

### Coordinator

Coordinators operate inside an event selected from their active memberships.
They can:

- use the operational dashboard, alerts, metrics, incidents, and Live Map;
- create and manage drivers, vehicles, event locations, and transfers;
- invite drivers and manage invitation delivery, resend, expiry, and revocation;
- generate client access links;
- run automatic assignment or apply a permitted manual assignment;
- inspect assignment explanations and transfers in `needs_attention`;
- view, add, edit, or clear service notes for transfers in their active event;
- reject a `needs_attention` transfer with a client-facing reason;
- supervise current driver positions and active routes;
- review active driver shifts, hours worked today, average duration, and recent
  completed sessions;
- manage operational transfer and incident states.

Normal coordinators do not create events from the operational sidebar. Event
administration belongs to a future organization/platform administration layer.

### Driver

Drivers can:

- register or sign in through a driver invitation;
- access only events where they have an active driver membership;
- start an idempotent recorded work shift, select standby, and share browser
  geolocation;
- view their current and upcoming assigned transfers;
- read the latest service notes for their assigned transfers;
- see passenger, route, capacity, and manually entered airport/flight context;
- confirm a service, go to pickup, mark pickup arrival, board the passenger,
  and complete the transfer;
- report an operational incident;
- end a shift when no active transfer blocks that action, preserving the
  completed session and worked duration.

### Client

Clients can:

- register or sign in through an event-scoped client access link;
- request immediate or scheduled standard/airport transfers;
- add optional service instructions and edit them before service execution;
- see only their own active transfers and history;
- see assignment, rejection, progress, and completion states;
- see a safe aggregate count of compatible nearby drivers;
- see the server-calculated ETA of their assigned driver;
- see when the assigned driver is ready at pickup;
- receive transactional notification attempts for rejection and driver arrival.

Clients never receive the list or exact positions of unassigned drivers.

## Event Context

Authentication establishes identity; `event_memberships` establishes access and
role for each event. After login:

- zero active events produces a clear no-events state;
- one active event is selected automatically;
- multiple active events use `/select-event`;
- the selection is stored in `veyro_active_event_id` and validated server-side;
- every operational query/action resolves the selected event and membership;
- changing events does not reuse another event's role or operational data.

The coordinator sidebar intentionally omits a general `Events` workspace. The
coordinator operates inside the selected event.

## Authentication And Invitations

Supabase Auth owns identities, passwords, sessions, verification, and recovery.
Veyro adds event access without creating a custom password system:

- login and logout;
- public base-account registration;
- email verification and password recovery through `/auth/callback`;
- PKCE `code` and OTP `token_hash + type` callback support;
- safe internal `next` preservation with open-redirect protection;
- driver invitations with hashed, expiring, revocable tokens;
- idempotent acceptance for new and existing users;
- client join links that can grant only the `client` role;
- resend/regeneration that invalidates the previous token;
- auth-sensitive audit records and `noindex` token pages.

Operational Veyro emails use the shared email service. Gmail SMTP is available
for low-volume pilots, Resend is adapter-ready, and `EMAIL_PROVIDER=none` keeps
manual links available without pretending delivery succeeded. Supabase Auth
verification/recovery emails still require Custom SMTP and Veyro templates in
the Supabase Dashboard. The sender can later move to an official Veyro domain.

## Driver Management

The coordinator can create or invite a driver from the active event. The flow
normalizes email, reuses existing identities/profiles, avoids duplicate driver
and membership rows, and respects disabled membership state. Invitation state,
email delivery state, driver operational state, and membership state remain
separate.

Server-side checks and RLS prevent a coordinator from managing drivers in an
unrelated event. Drivers and clients cannot use coordinator management actions.

## Location Management

Coordinators create and edit event locations using a normal address:

1. Type at least three characters.
2. Wait for debounced autocomplete suggestions.
3. Select a normalized result.
4. Confirm the address and coordinates on the map.
5. Drag the marker to the exact operational point when necessary.
6. Optionally use the reverse-geocoded approximate address.
7. Save through the protected server action.

Latitude and longitude remain stored but are not the primary inputs. The model
also stores formatted address, city, region, postal code, country, provider,
provider place ID, and `marker_adjusted` when available. Legacy locations with
coordinates but incomplete address metadata remain readable and editable.

The free development default is `GEOCODING_PROVIDER=photon`. The provider
boundary also supports Google and a private/self-hosted Nominatim endpoint.
Public Nominatim is not used for autocomplete because its policy forbids that
usage. Search/reverse endpoints require coordinator access, validate input,
apply rate limiting, cache repeated requests, and return normalized data only.

Potential duplicates are detected by provider place ID, normalized address,
name/address, and nearby coordinates. An intentional duplicate can be
confirmed rather than always blocked.

## Driver Current Locations

`driver_locations` stores the latest known position, not an unbounded history.
There is one row per `(event_id, driver_id)`, enforced by a unique constraint.
The first update inserts; later updates use an upsert and update the same row.
`recorded_at` is the device measurement time and `updated_at` is the accepted
database update time.

The coordinator Live Map listens to both initial inserts and later updates and
replaces the existing marker. Historical route storage is intentionally outside
the MVP and should later use a separate table with retention/privacy policies.

Duplicate verification:

```sql
select event_id, driver_id, count(*)
from public.driver_locations
group by event_id, driver_id
having count(*) > 1;
```

The expected result is zero rows.

## Driver Work Shifts

`driver_shifts` is the auditable work-session history. Starting a shift creates
one `active` row for the authenticated driver and event; a partial unique index
prevents a second active row. Repeated start/end requests are idempotent.
Ending a shift records `ended_at`, `duration_seconds`, optional final current
coordinates, and status `completed` while updating the operational driver
projection to `off_shift`.

The last `driver_locations` row is deliberately retained. Availability is
instead derived from an active shift: drivers without one are excluded from
Live Map markers, automatic assignment, and the client's nearby-driver count.
Realtime refreshes coordinator and driver views when a shift changes.
Coordinator Metrics uses the event timezone for active shifts, today's worked
hours, average completed-shift duration, off-shift drivers, and recent history.
Only owning drivers and coordinators of the same event can read shift rows;
start/end mutations run through authenticated database functions.

## Automatic Transfer Assignment

Automatic assignment evaluates a requested transfer as follows:

1. Load the event-scoped transfer.
2. Load geocoded pickup and drop-off.
3. Load active event drivers, memberships, vehicles, current locations, and
   schedules.
4. Reject candidates that fail shift, incident, vehicle, capacity, location
   freshness, event, or operational rules.
5. For each remaining driver, consider current location, active transfer,
   future transfers, real availability, ETA to pickup, new-service duration,
   post-drop-off buffer, and next-transfer compatibility.
6. Score viable candidates and order lower scores first.
7. Claim the best driver/vehicle atomically.
8. Persist ETA, routing, score components, and explanation metadata.
9. If no safe claim succeeds, set the transfer to `needs_attention`.

The engine supports standard and airport/flight-related transfers, passenger
and luggage capacity, a 10-minute post-drop-off buffer, larger airport pickup
margins, active-transfer chaining, and future-transfer protection. Flight data
is manually entered; no flight-status API is included.

TomTom is the pilot road-routing provider. It supplies road distance,
traffic-aware duration, traffic delay/no-traffic duration when available, and
arrival estimates. Haversine is an explicit low-confidence offline/fallback
provider; it is not traffic-aware. With fallback disabled, routing failure
leaves the transfer in `needs_attention`.

The final database claim uses a service-role-only transaction lock and repeats
critical eligibility checks to prevent overlapping concurrent assignments.

## Transfer Rejection

A coordinator may reject only a transfer in internal state `needs_attention`.
The action stores terminal state `rejected`, a controlled reason, client-facing
note, actor, timestamp, and delivery state. Assigned, active, completed,
cancelled, or already rejected transfers cannot use this transition.

The client sees the rejection and safe reason in Veyro. Email is attempted via
the configured provider; failure does not roll back the rejection. Rejected
transfers are excluded from automatic retries, manual assignment, driver work
queues, and active client transfer lists.

## Transfer Service Notes

Each transfer has one optional shared `notes` field. A client can add service
instructions during the request and edit them while the transfer is still in a
pre-service state. Coordinators can add, edit, or clear notes for transfers in
their active event. Assigned drivers receive the same current note as read-only
context on the dashboard and transfer list.

Updates are validated to 2,000 characters in the browser, Server Action, and
database. The action derives the active event and actor on the server, checks
client ownership or coordinator membership, and updates only the `notes`
column. `transfer_events` records that a note changed and the actor role, but
does not copy the note content into audit metadata. Existing transfer Realtime
refreshes propagate changes without exposing notes from unrelated transfers.

## Client Live Transfer Status

For a client's own transfer, the server returns only:

- aggregate nearby compatible-driver count;
- assignment/progress state;
- assigned-driver ETA and estimated arrival;
- pickup label;
- pickup-arrival readiness and timestamp.

The default nearby radius is `CLIENT_NEARBY_DRIVER_RADIUS_KM=0.05` (50 metres).
The count uses Haversine for an efficient radius check and filters membership,
shift, standby/availability, incidents, freshness, vehicle state, event, and
capacity. The assigned-driver ETA uses the shared RoutingProvider server-side.

When the assigned driver marks `driver_arrived`, the database records
`driver_arrived_at` once and creates one pending notification state. A
conditional delivery claim prevents duplicate email on double click. The
client UI is the durable fallback when email is unavailable.

## Live Map And Map UX

The coordinator Live Map displays current driver markers, event locations,
filters, search, map type controls, operational details, and Realtime refresh.
Selecting a driver with an active transfer requests TomTom route geometry from
a protected, rate-limited server service and displays only that driver's route.
Changing/deselecting the driver replaces/removes the previous route. A short
cache avoids recalculating unchanged routes on every location refresh.

Map interaction settings are shared. Wheel, trackpad, and pinch zoom are tuned
for gradual control and contained within the map surface; scrolling outside the
map remains normal. Pan, zoom buttons, marker click, and draggable location
markers remain available.

## Email And Notifications

`src/features/email/service.ts` owns sender identity, templates, provider
selection, sanitized errors, and delivery results. It is used for operational
invitations and transfer notifications instead of embedding SMTP in actions.

- Gmail SMTP uses TLS on `smtp.gmail.com:465` and a Google app password.
- `none` preserves manual-link/UI fallbacks.
- HTML and plain-text templates support English and Spanish.
- Sender, Reply-To, provider, and base URL are configurable.
- Secrets remain in `.env.local`/deployment secret storage only.

Supabase Auth emails are generated by Supabase but must use Veyro Custom SMTP,
sender identity, templates, and callback URLs configured in the Dashboard.

## Security Boundaries

- Supabase Auth establishes identity; event memberships establish access.
- RLS protects table reads/writes and Realtime visibility.
- Server Actions and Route Handlers validate role, active event, ownership,
  state transitions, and input again.
- Service-role access is server-only and paired with explicit application
  authorization checks.
- Clients cannot query all driver locations or assignment internals.
- Coordinator/driver/client data is isolated across events and owners.
- Invitation/join tokens are stored as hashes and never logged in full.
- TomTom, SMTP, and service-role secrets never use `NEXT_PUBLIC_`.
- `.env.local`, `.next`, `node_modules`, and `.pnpm-store` are ignored.

## MVP Scope

### Included

- responsive web application;
- coordinator, driver, and client dashboards;
- event-specific roles and context;
- registration, verification/recovery callbacks, invitations, and join links;
- driver, vehicle, location, transfer, incident, and alert operations;
- address geocoding and draggable operational markers;
- current driver location and coordinator Live Map;
- automatic assignment with TomTom routing, fallback, and explanations;
- transfer rejection and client-facing live status/arrival notification;
- English/Spanish UI, light/dark themes, email adapter, and demo seed.

### Outside The MVP

- native mobile applications and background-native tracking;
- CarPlay/Android Auto and turn-by-turn navigation;
- payments, invoicing, and advanced multi-tenant billing;
- live flight-status provider integration;
- full route/location history and retention management;
- advanced analytics, optimization, and VIP/client priority rules;
- push/WhatsApp notifications;
- final production domain, official email domain, SPF/DKIM/DMARC, and
  production deployment certification.

## Final Validation Status

Automated validation checks correctness, types, formatting, lint, and build.
The final device and workflow sign-off must be recorded in
[FINAL_TEST_PLAN.md](./FINAL_TEST_PLAN.md). Until those rows are manually moved
from `Pending` to `Passed`, Veyro should be described as **MVP feature-complete,
ready for final manual QA**, not production-ready.
