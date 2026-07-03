# Authentication

Veyro uses Supabase Auth for identity and keeps operational access separate from account creation.

## Principles

- Creating an account does not grant event access.
- Event access is granted only through active `event_memberships`.
- Public registration always creates a base client account.
- Driver access is created by invitation and activated after acceptance.
- Sensitive operations use server actions and validate event role server-side.

## Routes

- `/login`: email/password login, preserving safe `next` paths for invite and join flows.
- `/register`: public account creation with terms and privacy acceptance.
- `/verify-email`: confirmation state after sign-up.
- `/forgot-password`: generic password recovery request.
- `/reset-password`: password update after Supabase recovery callback.
- `/auth/callback`: exchanges Supabase auth codes and applies safe internal redirects.

`/auth/callback` supports both Supabase PKCE `code` callbacks and `token_hash + type` callbacks. The `next` parameter is accepted only when it is an internal path.

## Security

`SUPABASE_SERVICE_ROLE_KEY` is only used from server-only helpers. Tokens are never stored in plain text; invitations and join links store SHA-256 hashes.

Token-bearing pages such as `/invite/[token]`, `/join/[token]`, `/register`, `/verify-email`, and `/reset-password` are marked `noindex`.

## Supabase Auth URLs

Local:

```txt
Site URL: http://localhost:3000
Redirect URLs:
http://localhost:3000/auth/callback
http://localhost:3000/**
```

Production:

```txt
Site URL: https://your-domain.com
Redirect URLs:
https://your-domain.com/auth/callback
https://your-domain.com/**
```

## Email Branding

Supabase remains the internal Auth provider, but every Auth email should be sent through Veyro-controlled SMTP and Veyro-branded templates. See [SUPABASE_AUTH_EMAIL_SETUP.md](./SUPABASE_AUTH_EMAIL_SETUP.md).
