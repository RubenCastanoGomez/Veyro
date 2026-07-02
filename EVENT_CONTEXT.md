# Event Context

Veyro now requires every authenticated operational view to run inside one active event context.

## Source of Truth

- Cookie: `veyro_active_event_id`
- Server validation: `src/features/event-context/server.ts`
- Selection action: `src/features/event-context/actions.ts`
- Automatic activation route: `/select-event/activate`

The cookie is not trusted on its own. Server code validates that the signed-in user still has an active membership for the selected event and that the event itself is active.

## Login Flow

1. User signs in.
2. The server loads active event memberships.
3. Zero active events: redirect to `/select-event` and show an empty state.
4. One active event: set `veyro_active_event_id` and redirect to the dashboard for that event role.
5. Multiple active events: redirect to `/select-event`.

## Direct Routes

Private role layouts call `requireRole`. If no valid event context exists, the user is sent to `/select-event`.

If the selected event role does not match the requested interface, the user is redirected to the correct dashboard for the event role.

## Changing Event

The authenticated toolbar shows the current event. If the user has multiple active events, it becomes a compact selector.

Changing event:

- validates membership again on the server,
- updates `veyro_active_event_id`,
- redirects to the dashboard for the role in the new event,
- remounts realtime subscriptions using the new event id.

## Queries and Realtime

Operational queries derive the selected event from the server-validated context. Query-string `eventId` values are no longer the source of truth.

Realtime refresh subscriptions include the active event id in the channel key and apply `event_id` filters where the table supports them.

## Limitations

- Event creation is currently reserved for future organization/platform administration.
- Driver invitations and client join links are implemented for the active event context.
- If a user has multiple active memberships for the same event, Veyro resolves the highest operational role for that event.
