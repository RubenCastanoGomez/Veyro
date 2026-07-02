# Account Activation

Account activation in Veyro means both identity verification and event access.

## Identity

Supabase Auth owns:

- email/password sign-up
- email verification
- password recovery
- session creation through `/auth/callback`

`/auth/callback` accepts either a PKCE `code` or `token_hash + type`, then creates the session and returns to the safe internal `next` path.

## Event Access

Veyro owns:

- invitation token validation
- join link validation
- event membership creation
- role-specific dashboard routing

## Driver Activation

Driver operational profiles are created only when a valid driver invitation is accepted by the matching email account. This avoids creating drivers for people who have not accepted access yet.

Existing users can accept a new event invitation without creating duplicate Auth users, profiles, memberships, or driver rows.
