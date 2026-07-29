# SEC-001 Web Security Audit

## Scope And Evidence

- Audit date: 2026-07-29
- Initial commit: `0c4c4c1`
- Target: Veyro web application and shared validation packages
- Stack: Next.js 16, React 19, Supabase Auth/PostgreSQL/RLS/Realtime
- Target assurance: OWASP ASVS Level 2 where applicable
- Reviewed: auth/session handling, event context, Server Actions, five Route
  Handlers, exposed tables, RLS policies, RPCs/functions, state transitions,
  validation, errors, browser headers, caching, rate limiting, secrets, CI, and
  deployment documentation

The mobile application was not functionally changed. Shared Zod schemas became
strict, so both web and future mobile callers receive the same DTO boundary.

Primary references:

- [OWASP ASVS 5.0](https://owasp.org/www-project-application-security-verification-standard/)
- [OWASP Top 10:2025](https://owasp.org/Top10/2025/)
- [OWASP API Security](https://owasp.org/www-project-api-security/)
- [Next.js data security](https://nextjs.org/docs/app/guides/data-security)
- [Next.js Content Security Policy](https://nextjs.org/docs/app/guides/content-security-policy)
- [Supabase Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security)
- [Supabase database functions](https://supabase.com/docs/guides/database/functions)

## Initial Posture

The application already used server-side session resolution, event-scoped
memberships, RLS, hashed invitation tokens, safe redirects, and server-only
provider secrets. However, direct Supabase Data API access could bypass several
UI and Server Action restrictions. The most serious paths allowed role changes,
protected transfer fields, or driver operational fields to be supplied by an
authenticated browser.

## Findings Summary

| Severity | Total | Corrected | Partial | Pending external/backlog |
| -------- | ----: | --------: | ------: | -----------------------: |
| Critical |     3 |         3 |       0 |                        0 |
| High     |     9 |         8 |       1 |                        0 |
| Medium   |    10 |         2 |       2 |                        6 |
| Low      |     1 |         0 |       0 |                        1 |

`Corrected` means repository code plus an automated test exists. Migration
`20260729120000_web_security_hardening.sql` was applied to the linked Supabase
project on 2026-07-29 and verified through catalog queries and advisors.

## Critical And High Findings

### SEC-001 - User-controlled role escalation

- Category: authorization / mass assignment
- Surface: signup trigger, `profiles`, organizations
- Severity/probability: Critical / High
- Evidence: `handle_new_user` trusted `raw_user_meta_data.role`; the owner update
  policy allowed profile fields to be changed; a global coordinator role could
  create organizations.
- Exploit: an authenticated user could attempt to become a coordinator and
  cross a tenant administration boundary.
- Fix: new profiles always receive `client`; direct profile role/organization
  updates and global organization writes are removed.
- Files: `supabase/migrations/20260729120000_web_security_hardening.sql`
- Test: `tests/security/security-hardening.test.ts`
- Status: Corrected and deployed to the linked Supabase project
- ASVS: V4 Access Control, V5 Validation

### SEC-002 - Client transfer mass assignment

- Category: authorization / business logic
- Surface: direct `transfers` INSERT/UPDATE
- Severity/probability: Critical / High
- Evidence: client RLS checked membership/ownership but allowed protected status,
  assignment, routing, and event fields in the same row operation.
- Exploit: a client could bypass the transfer lifecycle or assign protected
  operational fields through PostgREST.
- Fix: direct client INSERT/UPDATE policies are removed. Validated Server Actions
  create and cancel with explicit DTOs, server-resolved identity/event checks,
  conditional state transitions, and server-only administration access.
- Files: migration, `src/features/operations/actions.ts`,
  `packages/validation/operations.ts`
- Test: security hardening and operations validation suites
- Status: Corrected and deployed to the linked Supabase project
- ASVS: V4 Access Control, V11 Business Logic, V13 API

### SEC-003 - Driver operational row mass assignment

- Category: authorization / business logic
- Surface: direct `drivers` UPDATE
- Severity/probability: Critical / High
- Evidence: the previous own-driver policy preserved `user_id` but allowed other
  driver columns, including event, vehicle, status, and incident state.
- Exploit: a driver could alter protected operational or tenant relationships.
- Fix: broad direct updates are removed. Existing constrained RPCs and
  event-scoped Server Actions remain the mutation boundary.
- Files: migration, `src/features/operations/actions.ts`
- Test: security hardening suite
- Status: Corrected and deployed to the linked Supabase project
- ASVS: V4 Access Control, V5 Validation

### SEC-004 - Access-link usage race

- Category: concurrency / authentication
- Surface: reusable client join links
- Severity/probability: High / Medium
- Evidence: membership activation and `use_count` increment were separate
  operations, allowing concurrent requests to exceed `max_uses`.
- Fix: service-role-only `consume_client_access_link` locks the link and
  membership rows, validates expiry/revocation/limits, activates membership, and
  increments usage atomically. Unexpected RPC results fail closed.
- Files: migration, `src/features/invitations/server.ts`,
  `src/types/database.ts`
- Test: security hardening and invitation suites
- Status: Corrected and deployed to the linked Supabase project
- ASVS: V2 Authentication, V11 Business Logic

### SEC-005 - Location and lifecycle writes outside an active shift

- Category: authorization / state machine
- Surface: `driver_locations`, driver transfer status
- Severity/probability: High / Medium
- Evidence: active membership was checked, but an ended/off-shift driver could
  still write current location or attempt lifecycle updates directly.
- Fix: location writes require an active shift in RLS and Server Action logic;
  transfer status transitions by a driver are protected by a database trigger.
- Files: migration, `src/features/operations/actions.ts`
- Test: security hardening and driver location suites
- Status: Corrected and deployed to the linked Supabase project
- ASVS: V4 Access Control, V11 Business Logic

### SEC-006 - Exposed internal functions and mutable search paths

- Category: database / RPC
- Surface: trigger helpers and `SECURITY DEFINER` functions
- Severity/probability: High / Medium
- Evidence: Supabase security advisor reported mutable `search_path` functions
  and executable trigger/security-definer helpers for `anon`/`authenticated`.
- Fix: function search paths are fixed, internal trigger helpers are revoked,
  only required authorization helpers are granted to authenticated users, and
  intended lifecycle RPCs retain their constrained access.
- Files: migration
- Test: security hardening suite plus post-deploy Supabase advisor
- Status: Corrected and advisor-verified. The advisor still reports the
  deliberately authenticated, argument-validating lifecycle/boolean RPCs;
  trigger helpers and mutable search paths no longer appear.
- ASVS: V4 Access Control, V13 API

### SEC-007 - State-changing GET for event selection

- Category: CSRF / HTTP semantics
- Surface: `/select-event/activate`
- Severity/probability: High / Medium
- Evidence: a GET request changed the active-event cookie.
- Fix: the route was removed. Single-event activation now submits the existing
  Server Action; Next Server Actions use POST and same-origin checks.
- Files: `app/select-event/page.tsx`,
  `src/features/event-context/components/auto-activate-event.tsx`
- Test: event context and security hardening suites
- Status: Corrected
- ASVS: V3 Session, V13 API

### SEC-008 - Internal database errors exposed to users

- Category: error handling / information disclosure
- Surface: operations Server Actions
- Severity/probability: High / Medium
- Evidence: raw Supabase/PostgreSQL messages could flow through `parseError`.
- Fix: public action responses are generic/translatable; known lifecycle codes
  are mapped without exposing database details; a recursive log redactor is
  available for structured logging.
- Files: `src/lib/security/safe-error.ts`,
  `src/features/operations/actions.ts`
- Test: security hardening suite
- Status: Corrected
- ASVS: V7 Error Handling and Logging

### SEC-009 - Missing CSP and security headers

- Category: browser hardening
- Surface: all web routes
- Severity/probability: High / Medium
- Evidence: Next configuration did not define CSP, HSTS, framing, MIME,
  referrer, permissions, or cross-origin policies.
- Fix: centralized production/development headers, explicit provider origins,
  no framing/objects, restricted permissions, production HSTS, hidden
  `X-Powered-By`, and a 256 KB Server Action body limit.
- Files: `src/lib/security/headers.ts`, `next.config.ts`
- Test: security hardening suite
- Status: Corrected
- ASVS: V3 Web Frontend Security, V8 Data Protection

### SEC-010 - Abuse protection is process-local

- Category: rate limiting
- Surface: sign-in, transfer mutation, driver location, provider proxy routes
- Severity/probability: High / Medium
- Evidence: sensitive flows lacked complete limits; current limiter is memory
  scoped and cannot coordinate multiple Vercel instances.
- Fix: secondary local limits were added to sign-in, transfer creation,
  cancellation, and location updates; existing geocoding/routing limits remain.
- Remaining: deploy a distributed backend or edge/WAF policy before production
  scale.
- Files: auth/operations actions and route handlers
- Test: existing request suites and source review
- Status: Partially implemented
- ASVS: V2 Authentication, V13 API

### SEC-011 - Internal incident and timeline overexposure

- Category: privacy / authorization
- Surface: `incidents`, `transfer_events`
- Severity/probability: High / Medium
- Evidence: clients involved in a transfer could read internal incidents and
  broad event metadata; users involved in a transfer could insert timeline
  events.
- Fix: incidents are coordinator/owning-driver only; client timeline visibility
  is allowlisted; writes are coordinator or assigned-driver only; driver
  incident references must match event and assignment.
- Files: migration
- Test: security hardening suite
- Status: Corrected and deployed to the linked Supabase project
- ASVS: V4 Access Control, V8 Data Protection

### SEC-012 - Unknown fields accepted by critical DTOs

- Category: validation / mass assignment
- Surface: shared auth and operations Zod schemas
- Severity/probability: High / Medium
- Evidence: object schemas stripped unknown properties rather than rejecting
  attempted protected fields.
- Fix: critical schemas are strict and actions construct explicit database
  payloads.
- Files: `packages/validation/auth.ts`,
  `packages/validation/operations.ts`
- Test: security hardening and validation suites
- Status: Corrected
- ASVS: V5 Validation, V13 API

## Medium And Low Findings

| ID      | Finding                                                                               | Status                 | Required follow-up                                                   |
| ------- | ------------------------------------------------------------------------------------- | ---------------------- | -------------------------------------------------------------------- |
| SEC-013 | Authenticated API responses lacked explicit private no-store caching                  | Corrected              | Keep using `privateJsonResponse` for new private handlers            |
| SEC-014 | Future-dated GPS samples could remain falsely recent                                  | Corrected              | Apply migration and monitor rejected samples                         |
| SEC-015 | Supabase leaked-password protection is disabled                                       | Pending external       | Enable in Supabase Auth after UX test                                |
| SEC-016 | MFA, CAPTCHA, session lifetime/reuse and Auth rate limits are not production-verified | Pending external       | Configure and test in Supabase Dashboard                             |
| SEC-017 | CSP still requires `unsafe-inline` for current Next/UI compatibility                  | Partial                | Move toward nonce/hash-based CSP after browser regression            |
| SEC-018 | No distributed rate limiter is configured                                             | Pending infrastructure | Add managed KV/edge/WAF limits                                       |
| SEC-019 | Audit/logging exists but lacks centralized redacted request correlation               | Partial                | Add request IDs and managed log retention                            |
| SEC-020 | Registry dependency audit was not executed                                            | Blocked                | Requires explicit approval because it transmits dependency inventory |
| SEC-021 | Vercel/GitHub production controls were not independently verified                     | Pending external       | Execute deployment checklist                                         |
| SEC-022 | No automated CSP violation reporting                                                  | Pending                | Add report endpoint/vendor after CSP baseline stabilizes             |
| SEC-023 | No formal security response SLA                                                       | Pending organizational | Assign owners and communication targets                              |

## Remote Database Verification

After migration deployment, catalog checks confirmed:

- zero forbidden legacy privilege/mass-assignment policies remain;
- checked functions have a fixed `search_path`;
- internal trigger functions are not executable by `anon` or `authenticated`;
- `consume_client_access_link` is executable only by `service_role`;
- both on-shift location policies and both security triggers exist;
- the signup function ignores role metadata and assigns `client`;
- the migration is recorded in the Supabase migration ledger.

Read-only integrity queries returned zero cross-event transfer assignments,
driver locations, or driver shifts. All existing coordinator profiles had an
active coordinator membership; no unrecognized role metadata was found. These
aggregate checks did not expose personal records.

The security advisor now reports only:

- intentional authenticated `SECURITY DEFINER` boolean/lifecycle RPCs whose
  bodies bind authorization to `auth.uid()` and validated event/driver state;
- leaked-password protection disabled, which remains a Supabase Dashboard task.

The performance advisor reports informational missing foreign-key indexes,
RLS init-plan optimizations, and duplicate permissive SELECT policies. These are
tracked as performance hardening rather than changed during the critical
security phase.

## XSS, Redirect, CORS, CSRF, And Secrets Review

- React-rendered notes/incidents remain text; no application
  `dangerouslySetInnerHTML` path was introduced.
- Redirect helpers accept local paths only.
- Private Route Handlers are same-origin application endpoints and emit no
  permissive CORS headers.
- State-changing event activation now uses a Server Action POST. Other reviewed
  mutations are Server Actions/RPCs rather than GET routes.
- Supabase service role, routing keys, mail credentials, and tokens remain
  server-side. `.env.local` is ignored and untracked.
- Provider responses are normalized; raw Nominatim/TomTom payloads and internal
  headers are not returned to clients.
- Existing Realtime subscriptions are event/transfer scoped and do not grant
  RLS bypass. Supabase Storage is not used by the current repository and is
  therefore not applicable to this audit.

## Validation Evidence

Final repository validation on 2026-07-29:

- `pnpm install --frozen-lockfile`: passed, lockfile unchanged;
- `CI=true pnpm typecheck`: passed for web, four shared packages, and mobile;
- `CI=true pnpm test`: 38 Vitest files / 211 tests and 6 Jest suites / 8 tests
  passed;
- `CI=true pnpm lint`: web and mobile passed with zero warnings;
- `CI=true pnpm exec prettier --check .`: passed;
- `CI=true pnpm exec next build --webpack`: passed, 17 static pages generated;
- `pnpm secrets:check`: passed for 402 repository files;
- production-mode local `/login`: HTTP 200 with the configured CSP, HSTS,
  framing, MIME, referrer, permissions, cross-origin, and private cache headers.

`pnpm audit --audit-level=high --prod` was not executed because permission to
transmit the dependency inventory to an external registry was not granted. It
is recorded as blocked rather than passed.

## Residual Risk

This audit reduces confirmed critical/high repository risks; it does not make
the system "completely secure." Production assurance still depends on
configuring Auth and distributed limits, verifying deployment headers over
HTTPS, enabling GitHub protections, and performing authorized cross-role
integration tests against a non-production Supabase project.
