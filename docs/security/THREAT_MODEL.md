# Veyro Web Threat Model

## Trust Boundaries

1. **Browser:** completely manipulable; UI visibility is not authorization.
2. **Next.js server:** validates sessions, event context, DTOs, and resource
   ownership; holds server-only provider/service credentials.
3. **Supabase Auth:** identity/session issuer; dashboard policy is an external
   control.
4. **PostgreSQL/Data API/Realtime:** final tenant and row boundary through RLS,
   constraints, triggers, and constrained RPCs.
5. **External providers:** geocoding, routing, and mail receive minimum required
   data and must not leak credentials to the browser.
6. **GitHub/Vercel/Expo:** supply-chain and deployment control planes.

## Assets

Accounts, sessions, roles, organizations, events, profiles, client data, current
driver locations, shifts, transfers, incidents, invitations/access links,
notes, vehicles, assignment explanations, audit events, database/service keys,
routing/geocoding keys, and mail credentials.

## Actors

Anonymous users, legitimate clients/drivers/coordinators, a user crossing event
or organization boundaries, a role-escalation attacker, a stolen-session
attacker, bots/scrapers, leaked-link holders, overprivileged collaborators, and
compromised external providers.

## Priority Abuse Cases And Mitigations

| Threat                                             | Security objective                             | Primary control                                 | Residual risk                               |
| -------------------------------------------------- | ---------------------------------------------- | ----------------------------------------------- | ------------------------------------------- |
| Client elevates role                               | Role comes from trusted server/database state  | Fixed signup role; no direct profile update     | Admin/dashboard compromise                  |
| Cross-event UUID access                            | Resource and actor share active event          | Server checks plus RLS                          | Needs remote negative integration suite     |
| Client sets transfer assignment/status             | Protected fields cannot be mass assigned       | Strict DTO and server-only mutation             | Service-role action bug                     |
| Driver alters vehicle/event/status                 | Driver cannot update broad row                 | Direct policy removed; constrained actions/RPCs | RPC regression                              |
| Driver writes another/current off-shift location   | Identity/event/shift bind every sample         | Server check, RLS helper, DB timestamp trigger  | Stolen active driver session                |
| Reused join link exceeds limit                     | Consumption is atomic and bounded              | Row-locking service RPC                         | Link theft before expiry                    |
| Internal incidents/assignment details reach client | Least-data disclosure                          | RLS allowlists and normalized DTOs              | UI/API regression                           |
| CSRF changes active event                          | Mutations require POST and origin checks       | Server Action                                   | Misconfigured reverse proxy allowed origins |
| Stored XSS in notes/incidents                      | User text is never rendered as HTML            | React escaping, length validation, CSP          | Future rich-text feature                    |
| Provider proxy abuse                               | Auth, role, limits, normalized output          | Protected handlers and local limits             | Distributed abuse without shared limiter    |
| Secret leakage                                     | Secrets remain server-side and out of Git/logs | Env conventions, scanner, redaction             | Dashboard/operator error                    |
| Compromised provider                               | Limit data and tolerate safe failure           | Provider abstraction and sanitized errors       | Availability/metadata exposure              |

## Assumptions

- Supabase service role is never shipped to the browser.
- Production uses HTTPS.
- Database migration and dashboard controls are applied separately.
- No authorized penetration test of production was performed in SEC-001.
