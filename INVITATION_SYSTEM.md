# Invitation System

## Data Model

`event_invitations` stores individual invitations.

- `event_id` and `organization_id` scope the invite.
- `normalized_email` prevents casing duplicates.
- `role` is the event role to activate.
- `status` is `pending`, `accepted`, `expired` or `revoked`.
- `token_hash` stores the SHA-256 hash of the one-time token.
- `metadata` stores driver setup data until the invited user accepts.

`event_access_links` stores revocable client join links. These links are limited to the `client` role.

## Driver Invites

Coordinators invite drivers from `/coordinator/drivers`. The coordinator never sets a password and never pastes a Supabase UID. The driver creates or uses their own account, then accepts the invite.

When accepted, Veyro creates or updates:

- `event_memberships`
- the event-specific `drivers` row
- assigned vehicle state, when a vehicle was preselected

## Idempotency

Pending duplicate invitations are updated rather than duplicated through a partial unique index on `event_id + normalized_email + role`.

Resending a pending or expired invitation updates the existing invitation, rotates the token hash, refreshes `expires_at`, increments `resend_count`, and invalidates the previous link.

Revoking an invitation marks it `revoked` and rotates the token hash so the previous URL cannot become valid again.

Accepting the same invitation twice by the same user is idempotent. It does not create duplicate memberships or duplicate driver rows.

## Email Delivery

If transactional email is not configured, Veyro still creates the invitation and returns a copyable link to the authorized coordinator. For a low-volume pilot, set `EMAIL_PROVIDER=gmail` with a Google app password. For higher volume, use a dedicated transactional provider such as Resend, Postmark, or SES.
