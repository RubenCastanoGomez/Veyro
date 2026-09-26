# App Store Privacy Declaration Preparation

> These documents and templates are implementation drafts based on the current Veyro product architecture and require final legal review before commercial production use.

This is a technical inventory, not a submitted Apple App Privacy or Google Play Data Safety declaration.

| Category            | Used                                        | Linked to user | Purpose / notes                                                                            |
| ------------------- | ------------------------------------------- | -------------- | ------------------------------------------------------------------------------------------ |
| Contact information | Yes                                         | Yes            | name, email and optional phone for account and event operations                            |
| User identifiers    | Yes                                         | Yes            | auth user, membership and installation IDs                                                 |
| Precise location    | Driver only, active shift                   | Yes            | assignment, live event operations, route/ETA; background capable; not advertising tracking |
| User content        | Yes                                         | Yes            | transfer notes, incident descriptions, flight/service information; operational only        |
| App interactions    | Limited                                     | Yes            | transfer lifecycle commands, shift and notification preferences                            |
| Push token          | Optional                                    | Yes            | operational notifications; disabled/purged on logout/invalid token                         |
| Diagnostics         | No dedicated analytics/crash SDK identified | N/A            | provider/infrastructure logs must be verified before submission                            |
| Purchases/financial | No                                          | No             | not implemented                                                                            |
| Advertising data    | No                                          | No             | no advertising or marketing tracking                                                       |

Precise Driver location is not exposed to Clients as coordinates and no continuous GPS history is created. Mobile uses SecureStore and SQLCipher for private local data. Before submission, verify final provider SDK behavior, production push configuration, retention, account deletion/contact process, privacy URL, data regions and platform definitions of “tracking.”
