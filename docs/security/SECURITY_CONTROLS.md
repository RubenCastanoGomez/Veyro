# Security Controls

Status values are evidence-based. Dashboard and production controls remain
pending until independently verified.

| Control                                             | Status                                            | Evidence                                                          |
| --------------------------------------------------- | ------------------------------------------------- | ----------------------------------------------------------------- |
| Server-side session resolution                      | Implemented and tested                            | Auth guards/actions and protected-route tests                     |
| Event-role authorization                            | Implemented and tested                            | Event-context helpers and tests                                   |
| Default client role on signup                       | Implemented, deployed, catalog-verified           | SEC-001 migration and security test                               |
| Direct profile role mutation blocked                | Implemented, deployed, catalog-verified           | SEC-001 migration                                                 |
| Explicit transfer mutation DTOs                     | Implemented and tested                            | Strict validation schemas and operations actions                  |
| Driver operational mass assignment blocked          | Implemented, deployed, catalog-verified           | SEC-001 migration                                                 |
| Active shift required for location/lifecycle writes | Implemented, deployed, catalog-verified           | Migration, Server Action, tests                                   |
| Atomic access-link consumption                      | Implemented, deployed, catalog-verified           | Service-role RPC and tests                                        |
| Token hashing at rest                               | Implemented and tested                            | Invitation migrations/security token tests                        |
| Safe local redirects                                | Implemented and tested                            | Auth callback/redirect tests                                      |
| RLS on operational tables                           | Catalog-reviewed; role integration test pending   | Migrations and RLS matrix                                         |
| Internal RPC execution revoked                      | Implemented and advisor-verified                  | SEC-001 migration                                                 |
| Strict Zod schemas for critical mutations           | Implemented and tested                            | Shared validation packages                                        |
| Generic user-facing errors                          | Implemented and tested                            | `safe-error.ts`                                                   |
| Sensitive structured-log redaction                  | Implemented and tested                            | `redactForLog`                                                    |
| Private API no-store responses                      | Implemented and tested                            | `private-response.ts`                                             |
| CSP and browser security headers                    | Implemented and tested locally                    | `headers.ts`; production response check pending                   |
| HSTS                                                | Implemented in production config                  | HTTPS production verification pending                             |
| CSRF protection                                     | Implemented/partial                               | Next Server Actions same-origin; production proxy origins pending |
| CORS restriction                                    | Implemented by absence of cross-origin allowlist  | Deployment response test pending                                  |
| Request body limit                                  | Implemented and typechecked                       | Next experimental Server Actions config                           |
| In-process rate limiting                            | Implemented and tested by existing request suites | Defense in depth only                                             |
| Distributed rate limiting                           | Pending Vercel/infrastructure                     | Backlog SEC-103                                                   |
| Leaked-password protection                          | Pending Supabase Dashboard                        | Advisor finding                                                   |
| MFA/CAPTCHA/session policy                          | Pending Supabase Dashboard                        | Backlog SEC-102                                                   |
| GitHub branch/dependency protections                | Pending GitHub Settings                           | Deployment checklist                                              |
| Central security logging/request IDs                | Partially implemented                             | Audit events and redactor; backlog SEC-105                        |
| Dependency vulnerability audit                      | Blocked pending approval                          | Registry inventory disclosure requires approval                   |
| Incident response procedure                         | Documented                                        | `INCIDENT_RESPONSE.md`                                            |
