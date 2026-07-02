# Registration Flow

## Without Event Access

1. User opens `/register`.
2. User creates an account and accepts legal terms.
3. Supabase Auth handles verification.
4. User reaches `/select-event`.
5. If no active memberships exist, Veyro shows the no-events state.

## With Invitation

1. User opens `/invite/[token]`.
2. If signed out, the user can log in or register.
3. Registration preserves the invitation token through `/auth/callback`.
4. Accepting the invite validates token, status, expiry and email.
5. Veyro activates the event membership and redirects to the role dashboard.

The callback supports both Supabase PKCE `code` links and `token_hash + type` email links. `next` is restricted to internal paths so invitation and join continuations are preserved without allowing open redirects.

## With Client Join Link

1. User opens `/join/[token]`.
2. Login or registration is required.
3. The link always grants only the `client` role.
4. Existing active memberships are reused; duplicates are not created.

Regenerating the client join link revokes the previous active link. Existing client memberships remain valid.
