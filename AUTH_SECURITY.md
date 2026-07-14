# Auth Security

## Implemented

- Service role client isolated in `src/lib/supabase/admin.ts`.
- Invitation and join tokens generated with 32 random bytes.
- Tokens are stored only as SHA-256 hashes.
- `next` redirects are restricted to same-origin relative paths.
- Registration does not grant event access.
- Driver role cannot be self-selected.
- Coordinator driver invitations are validated against the active event context.
- Client join links are forced to the `client` role.
- Minimal in-memory rate limiting protects registration and driver invite creation.
- Password recovery and invitation resend are rate limited.
- Forgot password returns the same success copy after provider calls, so the UI does not reveal whether an email belongs to an existing account.
- Auth audit rows record key invitation and join actions without tokens.
- `/auth/callback` logs only safe booleans and reason codes in development; it never logs full tokens.
- `event_invitations.token_hash` and `event_access_links.token_hash` are not selected by UI queries and are revoked from anon/authenticated column reads in the hardening migration.
- Gmail SMTP uses server-only environment variables. Logs mask recipients and never include app passwords, full invite URLs, or email bodies.

## Production Follow-Up


- Replace in-memory rate limiting with a durable shared store.
- Add provider webhook handling for email delivery events.
- Review legal pages before enabling real pilots.
- Consider database RPCs for stricter transactional acceptance if pilot traffic introduces high-concurrency acceptance races.
