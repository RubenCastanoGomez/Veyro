# Mobile Push Notifications

## Components

Migration `20260817160212_mobile_driver_operations.sql` adds:

- `device_installations` for per-user Expo tokens and installation state;
- `notification_preferences` for opt-in categories;
- `notification_outbox` for server-owned pending events;
- `notification_deliveries` for attempts and provider results.

Users can read/manage only their own installations and preferences. Outbox and
deliveries are server-only. Coordinators cannot read push tokens.

## Registration

Registration is explicit from each role Profile/More screen. The app asks notification
permission, obtains the EAS project-scoped Expo Push token and upserts it against
the authenticated user and installation. Tokens are never logged. A rejected
permission does not block core operations.

## Delivery

Transfer assignment/update/cancellation, vehicle/time/note changes and incident
updates enqueue generic Driver events. Migration
`20260824120000_mobile_client_coordinator_notifications.sql` adds Client transfer
events and Coordinator new-request, needs-attention and incident events. The
dispatcher atomically claims bounded
batches with `FOR UPDATE SKIP LOCKED`, applies preferences, sends through Expo
with a timeout and records the result. Invalid/unregistered tokens are disabled.
Retries are bounded and deduplicated by the outbox key. Expo tickets are followed
by receipt reconciliation; `DeviceNotRegistered` disables the installation.

Invoke the protected worker with:

```http
POST /api/internal/mobile-notifications
Authorization: Bearer <CRON_SECRET>
```

The worker also accepts `GET` for schedulers that cannot issue POST. `CRON_SECRET`
belongs only in the server environment. GitHub, Expo and the mobile
bundle must not receive it. Configure a production scheduler at an appropriate
frequency. Vercel Hobby schedules are too infrequent for operational push, so a
protected external scheduler or a supporting Vercel plan is required.

## Payload privacy and deep links

Lock-screen text is generic and contains no passenger, address, route, phone,
flight or notes. Payload data contains event/entity identifiers only. On tap,
the app requires an authenticated session, verifies active event membership and
refetches the entity under RLS before navigation. Push is never authorization or
the source of truth.

## Future production checks

- configure APNs/FCM credentials in EAS, not Git;
- configure and monitor the scheduler/worker frequency;
- test revoked tokens and duplicate delivery on physical devices;
- verify lock-screen copy in EN/ES;
- monitor outbox age and failed-attempt rate without PII.
