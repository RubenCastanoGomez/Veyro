# RLS Security Matrix

This matrix describes intended post-SEC-001 behavior. Verify it against staging
after applying the migration.

| Resource             | Anonymous | Client                                                                | Driver                                       | Coordinator                                 | Server/service role                              |
| -------------------- | --------- | --------------------------------------------------------------------- | -------------------------------------------- | ------------------------------------------- | ------------------------------------------------ |
| `profiles`           | None      | Own read                                                              | Own read                                     | Event-member profiles read                  | Controlled administration                        |
| `organizations`      | None      | Membership-scoped read only                                           | Membership-scoped read only                  | Scoped read; no direct global create/update | Validated administration                         |
| `events`             | None      | Active memberships                                                    | Active memberships                           | Managed event access                        | Validated administration                         |
| `event_memberships`  | None      | Own/event-scoped read                                                 | Own/event-scoped read                        | Event-scoped read; writes via server        | Create/update invitations and joins              |
| `event_invitations`  | None      | No operational access                                                 | Relevant acceptance flow via server          | Event-scoped read; no direct writes         | Create/resend/revoke/accept                      |
| `event_access_links` | None      | Consume through server                                                | None                                         | Event-scoped read; no direct writes         | Token lookup, atomic consumption, and management |
| `event_locations`    | None      | Event-scoped read                                                     | Event-scoped read                            | Event-scoped CRUD                           | Administrative repair                            |
| `vehicles`           | None      | No internal fleet read unless existing transfer DTO exposes safe data | Assigned/event-scoped operational read       | Event-scoped CRUD                           | Administrative repair                            |
| `drivers`            | None      | No driver list/location access                                        | Own/event-scoped read; no broad update       | Event-scoped management                     | Validated mutations                              |
| `driver_locations`   | None      | No direct access                                                      | Own read/write only with active shift        | Event-scoped read                           | Administrative repair                            |
| `driver_shifts`      | None      | None                                                                  | Own event shift read/start/end               | Event-scoped read                           | Validated lifecycle                              |
| `transfers`          | None      | Own event transfers read; create/cancel/notes through server          | Assigned event transfers read/lifecycle RPC  | Event-scoped management                     | Assignment/rejection/notifications               |
| `transfer_events`    | None      | Own safe event-type allowlist                                         | Assigned transfer timeline/write             | Event-scoped timeline/write                 | Validated system events                          |
| `incidents`          | None      | None                                                                  | Own event incidents; assigned transfer scope | Event-scoped management                     | Administrative repair                            |

## Mandatory Negative Checks

1. Client A cannot read/update Client B transfer.
2. Driver A cannot write Driver B location or lifecycle state.
3. Event A actors cannot supply Event B resource IDs.
4. Unknown UUID and unauthorized UUID produce equivalent safe application
   responses.
5. Direct client transfer INSERT/UPDATE and direct driver row UPDATE fail.
6. Off-shift driver location and status transition fail.
7. Clients cannot read incidents or internal assignment timeline events.
8. `anon` cannot execute internal trigger/security-definer functions.
