import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { LEGAL_DOCUMENT_VERSIONS } from "@veyro/domain";
import { registerSchema } from "@veyro/validation";

const root = process.cwd();
const read = (path: string) => readFileSync(join(root, path), "utf8");
const migrationPath =
  "supabase/migrations/20260926093232_legal_privacy_readiness.sql";

describe("legal and privacy production readiness", () => {
  it("publishes complete public legal routes with dated versions", () => {
    for (const route of [
      "privacy",
      "terms",
      "legal",
      "cookies",
      "driver-location"
    ]) {
      expect(existsSync(join(root, `app/(public)/${route}/page.tsx`))).toBe(
        true
      );
    }

    expect(Object.values(LEGAL_DOCUMENT_VERSIONS)).toEqual([
      "2026-09-26",
      "2026-09-26",
      "2026-09-26",
      "2026-09-26",
      "2026-09-26"
    ]);
    expect(read("src/features/legal/legal-content.ts")).not.toContain(
      "placeholder-2026-07"
    );
  });

  it("requires Terms while treating Privacy as acknowledgement", () => {
    const base = {
      email: "adult@example.com",
      firstName: "Adult",
      invitationToken: null,
      joinToken: null,
      lastName: "User",
      locale: "en" as const,
      password: "Secure123",
      passwordConfirmation: "Secure123"
    };

    expect(
      registerSchema.safeParse({ ...base, acceptedTerms: false }).success
    ).toBe(false);
    expect(
      registerSchema.safeParse({ ...base, acceptedTerms: true }).success
    ).toBe(true);
    const registration = read("src/features/auth/actions.ts");
    expect(registration).toContain('.from("legal_acceptances")');
    expect(registration).toContain('document_type: "terms"');
    expect(registration).toContain('document_type: "privacy"');
    expect(registration).not.toContain("privacy_acknowledged_at");
  });

  it("stores append-only, user-scoped acceptance evidence", () => {
    const migration = read(migrationPath);
    expect(migration).toContain("create table public.legal_acceptances");
    expect(migration).toContain("user_id = auth.uid()");
    expect(migration).toContain(
      "No insert/update/delete policy is intentional"
    );
    expect(migration).toContain(
      "document_type = 'terms' and action = 'accepted'"
    );
    expect(migration).toContain("'driver_location_notice'");
    expect(migration).toContain("or membership.role = 'driver'");
    expect(migration).toContain("revoke all on table public.legal_acceptances");
    expect(migration).not.toContain("raw_user_meta_data");
    expect(migration).not.toContain("auth_user_legal_evidence");
    expect(migration).not.toContain(
      'create policy "Users can insert their own legal evidence"'
    );
  });

  it("uses the current notice version and does not repeatedly prompt acknowledged users", () => {
    const service = read(
      "apps/mobile/src/features/driver/driver-location-notice.service.ts"
    );
    const home = read("apps/mobile/src/features/driver/driver-home-screen.tsx");
    const migration = read(migrationPath);
    expect(service).toContain("LEGAL_DOCUMENT_VERSIONS.driverLocationNotice");
    expect(service).toContain('.eq("action", "acknowledged")');
    expect(service).toContain('.eq("event_id", eventId)');
    expect(migration).toContain("then target_event_id");
    expect(home).toContain("hasAcknowledgedDriverLocationNotice");
    expect(home).toContain("setLocationNoticeVisible(true)");
  });

  it("stops native tracking after authorization is revoked", () => {
    const backgroundTask = read(
      "apps/mobile/src/features/location/background-task.ts"
    );
    const provider = read(
      "apps/mobile/src/features/location/driver-tracking-provider.tsx"
    );
    expect(backgroundTask).toContain("isDriverLocationAuthorizationError");
    expect(backgroundTask).toContain(
      "Location.stopLocationUpdatesAsync(DRIVER_LOCATION_TASK)"
    );
    expect(provider).toContain(
      'if (!eventId && ["active", "limited"].includes(status))'
    );
  });

  it("removes only the ending Driver's live location and preserves shift endpoints", () => {
    const migration = read(migrationPath);
    expect(migration).toContain(
      "ended_location_latitude = current_location.latitude"
    );
    expect(migration).toContain("delete from public.driver_locations");
    expect(migration).toContain("driver_id = current_driver.id");
    expect(migration).toContain("last_known_latitude = null");
    expect(migration).toContain("last_known_longitude = null");
  });

  it("keeps retention cleanup scoped, configurable and dry-run by default", () => {
    const migration = read(migrationPath);
    expect(migration).toContain("target_execute boolean default false");
    expect(migration).toContain("interval '24 months'");
    expect(migration).toContain("interval '90 days'");
    expect(migration).toContain("interval '30 days'");
    expect(migration).toContain("interval '12 months'");
    expect(migration).toContain("to service_role");
    expect(migration).toContain("if not target_execute then");
  });

  it("gives multi-user access links finite defaults and clear UI", () => {
    const action = read("src/features/invitations/actions.ts");
    const card = read(
      "src/features/invitations/components/client-access-link-card.tsx"
    );
    expect(action).toContain("CLIENT_ACCESS_LINK_TTL_DAYS");
    expect(action).toContain("CLIENT_ACCESS_LINK_MAX_USES");
    expect(action).toContain("expires_at: expiresAt");
    expect(action).toContain("max_uses:");
    expect(card).toContain("clientAccessLinkLimits");
  });

  it("documents the no-CMP decision and production gates", () => {
    expect(read("docs/legal/README.md")).toContain(
      "SCHEDULER CONFIGURATION REQUIRED"
    );
    expect(read("docs/legal/README.md")).toContain(
      "not currently an incorporated company"
    );
    expect(read("docs/legal/DATA_SUBJECT_REQUEST_PROCEDURE.md")).toContain(
      "MANUAL LEGAL REVIEW REQUIRED"
    );
    expect(read("docs/legal/PRODUCTION_LEGAL_CHECKLIST.md")).toContain(
      "LEGAL_REQUIRE_COMPLETE=true"
    );
  });
});
