# Event Membership Model

Veyro separates broad profile data from operational access.

## Platform / Profile Role

`profiles.role` remains as a legacy/global profile role. It is useful for bootstrapping and future platform or organization administration, but it is not enough to enter operational dashboards.

## Event Role

Operational access depends on `event_memberships`.

Current columns:

- `id`
- `event_id`
- `user_id`
- `role`
- `status`
- `joined_at`
- `created_at`
- `updated_at`

Supported roles are currently the existing `app_role` enum:

- `client`
- `driver`
- `coordinator`

Supported membership statuses:

- `invited`
- `active`
- `disabled`
- `revoked`

Only `active` memberships grant event access.

Driver invitations are tracked in `event_invitations` while pending. They do not create operational access until the invited user accepts with the matching email. Client join links create active `client` memberships only after token validation.

## Role Resolution

Veyro resolves one operational role per selected event. If older data contains multiple memberships for the same user and event, the highest operational role is used:

`coordinator > driver > client`

This keeps the current data compatible without implementing a full multi-role switcher yet.

## RLS

The database functions `is_event_member` and `has_event_role` now require `event_memberships.status = 'active'`.

Operational event creation and event updates are blocked for normal authenticated operational users. A future administration surface should introduce owner/admin permissions deliberately.

## Indexes

The migration adds:

- `event_memberships(user_id, status)`
- `event_memberships(event_id, role, status)`

These support login event resolution and event-scoped authorization checks.
