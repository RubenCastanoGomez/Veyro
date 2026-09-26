# Veyro Legal & Privacy Implementation

> These documents and templates are implementation drafts based on the current Veyro product architecture and require final legal review before commercial production use.

## Status

VEYRO is a product and brand. It is not currently an incorporated company. Public identity values come from `src/config/legal.ts` and remain explicit placeholders until the operator exists and its details are verified. Run `pnpm legal:check`; development reports `CONFIGURATION REQUIRED`, while a commercial release gate can set `LEGAL_REQUIRE_COMPLETE=true`.

Document versions are defined once in `@veyro/domain` and currently use `2026-09-26`. Public documents are available in English and Spanish at `/privacy`, `/terms`, `/legal`, `/cookies`, and `/driver-location`.

The migration is validated in source but has not been applied remotely because the Supabase CLI is not authenticated. Run `pnpm dlx supabase@latest login`, verify the linked project, then apply the pending migration through the normal migration workflow. Do not paste the SQL into the dashboard outside migration history.

## Privacy architecture

- Veyro is designed as B2B event-mobility software. The event operator may be controller for operational event data; Veyro may act as processor under the applicable contract and independently for security, administration, legal compliance and infrastructure operation.
- Registration requires acceptance of Terms and records Privacy as acknowledged, not blanket consent.
- `legal_acceptances` is append-only to authenticated users. Registration evidence is created from the server-controlled sign-up metadata; the mobile location notice is acknowledged through a constrained RPC using `auth.uid()`.
- Driver precise location is used only during an active shift. Coordinators may see the current point; Clients never receive exact coordinates. One current row is kept, not GPS history. End Shift records its endpoint, deletes the live row and clears denormalized precise coordinates atomically.
- Mobile keeps at most one pending GPS point for five minutes.

## Operations

- Retention cleanup is implemented as a service-role-only, dry-run-by-default function. **SCHEDULER CONFIGURATION REQUIRED.** Do not enable destructive execution until contractual and legal policy is approved and a dry-run is reviewed.
- Data-subject requests require scoped identity verification and manual legal review before destructive action.
- No analytics, advertising or marketing trackers are currently integrated. No CMP/banner is required for the present strictly necessary technologies. Reassess before adding non-essential technology.

## Verification findings

- **WEB-LEGAL-001 — Login/select-event `Failed to fetch` (development/tooling):** the reported client showed a stale Next.js Webpack bundle. After removing only generated `.next` output, starting a cold Webpack development server and performing a clean demo login, the event-selection Server Action completed with HTTP 200, persisted the active-event cookie, redirected to the role-correct shell and survived a reload. No Supabase, session, middleware or legal-layer failure reproduced, so production code was not changed.
- **WEB-UI-001 — Dark sidebar contrast (P2 visual):** the shared navigation surface always inherited the Deep Navy treatment, while utility color classes retained the light-on-dark foreground cascade. Theme restoration also read browser storage during the first client render and the portal mount did not have a notifying client state, which could make the shell inconsistent after reload. Dark mode now overrides the shared surface with the approved Warm White token values and explicit Navy/Deep Navy foreground, muted, active and focus colors. Theme restoration runs after hydration and the desktop portal mounts from client state. The same rules cover expanded, collapsed and mobile-drawer navigation without changing routes or behavior.

## Configuration required before commercial production

- Legal operator name, identifier, registered address, country and legal/privacy contact emails.
- Final controller/processor and DPA review.
- Provider DPAs, subprocessor list, regions and international-transfer safeguards.
- Final email provider and production infrastructure configuration.
- Retention schedule approval and scheduler deployment.
- Apple App Privacy and Google Play Data Safety submissions.
- Final review by qualified legal counsel.
