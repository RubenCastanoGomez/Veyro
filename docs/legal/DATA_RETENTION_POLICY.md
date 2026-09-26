# Data Retention Policy

> These documents and templates are implementation drafts based on the current Veyro product architecture and require final legal review before commercial production use.

These are configurable product defaults, not assertions of legally mandated periods.

| Data                                           | Purpose                          | Default           | Trigger                    | Action                                                                                    | Review                       |
| ---------------------------------------------- | -------------------------------- | ----------------- | -------------------------- | ----------------------------------------------------------------------------------------- | ---------------------------- |
| Current precise Driver location                | Live operations, assignment, ETA | Active shift only | Successful End Shift       | delete `driver_locations`; clear Driver denormalized coordinates; preserve shift endpoint | Implemented                  |
| Pending mobile GPS point                       | Network recovery                 | 5 minutes         | point created offline      | replace with newest; discard at TTL                                                       | Implemented                  |
| Completed/cancelled/rejected/no-show transfers | operations, disputes, reporting  | 24 months         | terminal update            | delete only through approved cleanup                                                      | MANUAL LEGAL REVIEW REQUIRED |
| Completed/cancelled shifts                     | worked-time record               | 24 months         | `ended_at`                 | approved cleanup                                                                          | MANUAL LEGAL REVIEW REQUIRED |
| Resolved/dismissed incidents                   | operations and safety            | 24 months         | resolution/create date     | approved cleanup                                                                          | MANUAL LEGAL REVIEW REQUIRED |
| Expired/consumed/revoked invitations           | access audit                     | 90 days           | terminal status            | approved cleanup                                                                          | Review required              |
| Terminal notification outbox/deliveries        | delivery troubleshooting         | 90 days           | sent/failed processing     | cascade cleanup                                                                           | Review required              |
| Command receipts                               | idempotency                      | 30 days           | command creation           | approved cleanup                                                                          | Implemented mechanism        |
| Auth audit logs                                | security                         | 12 months         | log creation               | approved cleanup                                                                          | Review required              |
| Disabled stale device installations            | push/security hygiene            | 90 days           | disabled and last seen     | delete token/installation row                                                             | Review required              |
| Legal acceptance evidence                      | accountability                   | policy-dependent  | account/document lifecycle | retain pending legal schedule                                                             | MANUAL LEGAL REVIEW REQUIRED |

`cleanup_expired_operational_data` is service-role-only, configurable, and dry-run by default. Review relationships and dry-run counts before `target_execute=true`. **SCHEDULER CONFIGURATION REQUIRED.** Legal holds, disputes, billing and contractual obligations override automated cleanup.
