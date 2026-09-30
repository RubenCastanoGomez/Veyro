# Veyro Legal & Privacy Implementation

> These documents and templates are implementation drafts based on the current Veyro product architecture and require final legal review before commercial production use.

## Status

VEYRO is a product and brand. It is not currently an incorporated company. Public identity values come from `src/config/legal.ts` and remain explicit placeholders until the operator exists and its details are verified. Run `pnpm legal:check`; development reports `CONFIGURATION REQUIRED`, while a commercial release gate can set `LEGAL_REQUIRE_COMPLETE=true`.

Document versions are defined once in `@veyro/domain` and currently use `2026-09-26`. Public documents are available in English and Spanish at `/privacy`, `/terms`, `/legal`, `/cookies`, and `/driver-location`.

The legal/privacy migration is applied to the verified Veyro development project (`ymabuyugylrmbtcxwblw`, `eu-west-1`). Migration history was reconciled through the official Supabase workflow: equivalent historical migrations were not re-executed, and the legal migration was applied once. The remote schema, RLS and directed security probes have been verified.

## Privacy architecture

- Veyro is designed as B2B event-mobility software. The event operator may be controller for operational event data; Veyro may act as processor under the applicable contract and independently for security, administration, legal compliance and infrastructure operation.
- Registration requires acceptance of Terms and records Privacy as acknowledged, not blanket consent.
- `legal_acceptances` is append-only. Authenticated users can read only their own evidence and cannot insert, update or delete it directly. Registration evidence is written by a controlled server-side flow using canonical document versions and server timestamps; it does not rely on mutable `raw_user_meta_data`. The mobile location notice is acknowledged through a constrained RPC using `auth.uid()` and the validated event scope.
- Driver precise location is used only during an active shift. Coordinators may see the current point; Clients never receive exact coordinates. One current row is kept, not GPS history. End Shift records its endpoint, deletes the live row and clears denormalized precise coordinates atomically.
- Mobile keeps at most one pending GPS point for five minutes.

## Operations

- Retention cleanup is implemented as a service-role-only, dry-run-by-default function. **SCHEDULER CONFIGURATION REQUIRED.** Do not enable destructive execution until contractual and legal policy is approved and a dry-run is reviewed.
- Data-subject requests require scoped identity verification and manual legal review before destructive action.
- No analytics, advertising or marketing trackers are currently integrated. No CMP/banner is required for the present strictly necessary technologies. Reassess before adding non-essential technology.

## Verification findings

- **WEB-LEGAL-001 — Login/select-event `Failed to fetch` (development/tooling):** the reported client showed a stale Next.js Webpack bundle. After removing only generated `.next` output, starting a cold Webpack development server and performing a clean demo login, the event-selection Server Action completed with HTTP 200, persisted the active-event cookie, redirected to the role-correct shell and survived a reload. No Supabase, session, middleware or legal-layer failure reproduced, so production code was not changed.
- **WEB-UI-001 — Dark sidebar contrast (P2 visual):** the shared navigation surface always inherited the Deep Navy treatment, while utility color classes retained the light-on-dark foreground cascade. Theme restoration also read browser storage during the first client render and the portal mount did not have a notifying client state, which could make the shell inconsistent after reload. Dark mode now overrides the shared surface with the approved Warm White token values and explicit Navy/Deep Navy foreground, muted, active and focus colors. Theme restoration runs after hydration and the desktop portal mounts from client state. The same rules cover expanded, collapsed and mobile-drawer navigation without changing routes or behavior.
- **LEGAL-PRIVACY-001 — Mutable registration metadata (P1):** the initial implementation could derive legal evidence from mutable `raw_user_meta_data`. Evidence is now inserted by a controlled server-side registration flow using the authenticated user, canonical document versions and server-side timestamps. A real QA registration produced exactly one Terms acceptance and one Privacy acknowledgement at version `2026-09-26`; direct authenticated writes remain blocked by RLS/grants.
- **LEGAL-PRIVACY-002 — Location Notice event scope (P1):** the acknowledgement validated an event but could persist evidence without that scope. The RPC now requires and stores the validated event, and idempotency checks include the same event. Directed Driver QA confirmed the correct Driver/event pair and no cross-event reuse.
- **MOBILE-LEGAL-001 — Driver Location Notice i18n (P2):** the screen resolved `mobile.legal.*` keys that were absent from the locale files, exposing humanized key names. The English and Spanish mobile legal namespaces now contain the complete versioned notice. Android regression rendered the Spanish notice correctly before tracking.
- **QA-ENV-001 — Android emulator virtual GPS (environment):** the emulator initially stopped delivering fresh coordinates despite valid permissions and an active foreground service. Using the emulator's official test-location provider restored input; the backend accepted one current point and tracking passed. No product change was required.

## Directed validation

- Registration evidence: PASS using the real registration flow; exactly two canonical, append-only records were created for the QA user.
- Legal acceptance RLS and ownership: PASS for own reads, anonymous access denial, cross-user/cross-event isolation and blocked direct insert/update/delete attempts.
- Driver Location Notice, Start Shift and tracking: PASS on Android API 36 with version `2026-09-26` and event-scoped evidence.
- End Shift live-location cleanup: PASS; the shift completed, tracking stopped and the Driver/event live row was removed without affecting other Drivers or events.
- Remote tracking reconciliation: PASS; remote shift termination reconciled the UI/service and later points were rejected with `active_shift_required`.
- Retention dry-run: PASS; before/after data was unchanged, administrative access was enforced and repeated dry-runs were non-destructive. **SCHEDULER CONFIGURATION REQUIRED.**
- Access-link security: PASS for seven-day expiry, default 250 uses, hashed-token storage, idempotent consumption, regeneration and revocation.
- Mobile legal links, cold login/event selection and light/dark Coordinator sidebar: PASS.
- Final consistency found no duplicate active-shift keys, duplicate legal-acceptance keys, active QA access links, reserved Drivers without an active transfer or new QA incidents. One inherited demo live-location row without an active shift predates this phase and was not modified.

## Configuration required before commercial production

- Legal operator name, identifier, registered address, country and legal/privacy contact emails.
- Final controller/processor and DPA review.
- Provider DPAs, subprocessor list, regions and international-transfer safeguards.
- Final email provider and production infrastructure configuration.
- Retention schedule approval and scheduler deployment.
- Apple App Privacy and Google Play Data Safety submissions.
- Final review by qualified legal counsel.
