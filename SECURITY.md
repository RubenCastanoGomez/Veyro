# Veyro Security Policy

Veyro handles personal data, live driver locations, event memberships, and
transport operations. Security reports should therefore be handled privately.

## Supported Version

Security fixes are applied to the current `main` branch. No older release line
is currently maintained.

## Reporting a Vulnerability

Use GitHub private vulnerability reporting for the repository when it is
enabled, or contact the repository owner privately. Do not open a public issue
containing:

- credentials, tokens, cookies, API keys, or personal data;
- a working exploit against a live environment;
- exact live driver locations or customer transfer data.

Include the affected surface, reproduction steps using non-production data,
impact, and any suggested mitigation. Do not test against production data
without explicit written authorization.

## Operational Rules

- Secrets belong in local or managed environment variables, never Git.
- `.env.local` must remain ignored and untracked.
- Browser input, IDs, roles, tenant IDs, and state fields are untrusted.
- Authorization is enforced in Server Actions/Route Handlers and PostgreSQL
  RLS/RPCs.
- Production security settings must be verified separately in Supabase,
  Vercel, GitHub, DNS, and provider dashboards.

The current audit, controls, backlog, testing guidance, and response procedure
are under [`docs/security`](./docs/security/SECURITY_AUDIT.md).
