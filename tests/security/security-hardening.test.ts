import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { signInSchema } from "@veyro/validation";
import { createTransferSchema } from "@/lib/validation/operations";
import {
  buildContentSecurityPolicy,
  getSecurityHeaders
} from "@/lib/security/headers";
import {
  getSafeActionErrorMessage,
  redactForLog
} from "@/lib/security/safe-error";
import {
  privateJsonResponse,
  privateNoStoreHeaders
} from "@/lib/security/private-response";

const root = process.cwd();

function readProjectFile(path: string) {
  return readFileSync(join(root, path), "utf8");
}

describe("SEC-001 web security hardening", () => {
  it("sets restrictive production browser security headers", () => {
    const headers = Object.fromEntries(
      getSecurityHeaders({
        isDevelopment: false,
        supabaseUrl: "https://example.supabase.co"
      }).map(({ key, value }) => [key, value])
    );

    expect(headers["Content-Security-Policy"]).toContain(
      "frame-ancestors 'none'"
    );
    expect(headers["Content-Security-Policy"]).toContain("object-src 'none'");
    expect(headers["Content-Security-Policy"]).toContain(
      "connect-src 'self' https://example.supabase.co wss://example.supabase.co"
    );
    expect(headers["Content-Security-Policy"]).not.toContain("'unsafe-eval'");
    expect(headers["Strict-Transport-Security"]).toBe("max-age=31536000");
    expect(headers["Permissions-Policy"]).toContain("geolocation=(self)");
    expect(headers["Referrer-Policy"]).toBe("no-referrer");
    expect(headers["X-Content-Type-Options"]).toBe("nosniff");
    expect(headers["X-Frame-Options"]).toBe("DENY");
  });

  it("keeps local development compatible without enabling HSTS", () => {
    const headers = Object.fromEntries(
      getSecurityHeaders({ isDevelopment: true }).map(({ key, value }) => [
        key,
        value
      ])
    );

    expect(headers["Content-Security-Policy"]).toContain("'unsafe-eval'");
    expect(headers["Strict-Transport-Security"]).toBeUndefined();
  });

  it("does not add invalid origins to the content security policy", () => {
    const policy = buildContentSecurityPolicy({
      isDevelopment: false,
      supabaseUrl: "javascript:alert(1)"
    });

    expect(policy).not.toContain("javascript:");
    expect(policy).toContain("connect-src 'self'");
  });

  it("returns private no-store JSON responses for authenticated APIs", async () => {
    const response = privateJsonResponse(
      { status: "ok" },
      {
        headers: { "Retry-After": "60" },
        status: 429
      }
    );

    expect(response.status).toBe(429);
    expect(response.headers.get("Cache-Control")).toBe(
      privateNoStoreHeaders["Cache-Control"]
    );
    expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(response.headers.get("Retry-After")).toBe("60");
    await expect(response.json()).resolves.toEqual({ status: "ok" });
  });

  it("keeps internal errors and sensitive log fields out of user output", () => {
    const internalMessage =
      "duplicate key value violates unique constraint transfers_pkey";

    expect(getSafeActionErrorMessage()).not.toContain(internalMessage);
    expect(
      redactForLog({
        authorization: "Bearer secret",
        nested: {
          apiKey: "secret-key",
          email: "safe@example.com",
          refresh_token: "refresh-secret"
        },
        problem: new Error(internalMessage)
      })
    ).toEqual({
      authorization: "[REDACTED]",
      nested: {
        apiKey: "[REDACTED]",
        email: "safe@example.com",
        refresh_token: "[REDACTED]"
      },
      problem: { name: "Error" }
    });
  });

  it("rejects unknown privileged fields in public mutation schemas", () => {
    expect(
      signInSchema.safeParse({
        email: "client@example.com",
        password: "Demo1234!",
        role: "coordinator"
      }).success
    ).toBe(false);

    expect(
      createTransferSchema.safeParse({
        assignedDriverId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        destinationLocationId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
        eventId: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
        originLocationId: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
        passengerCount: 1,
        passengerReference: "Security test",
        pickupMode: "now",
        priority: "normal",
        status: "completed"
      }).success
    ).toBe(false);
  });

  it("uses a POST Server Action instead of a GET mutation for event activation", () => {
    const page = readProjectFile("app/select-event/page.tsx");
    const autoActivate = readProjectFile(
      "src/features/event-context/components/auto-activate-event.tsx"
    );

    expect(existsSync(join(root, "app/select-event/activate/route.ts"))).toBe(
      false
    );
    expect(page).toContain("AutoActivateEvent");
    expect(autoActivate).toContain("selectActiveEventAction");
    expect(autoActivate).toContain("requestSubmit()");
  });

  it("removes direct privilege escalation and transfer mass assignment policies", () => {
    const migration = readProjectFile(
      "supabase/migrations/20260729105513_web_security_hardening.sql"
    );
    const handleNewUser = migration.slice(
      migration.indexOf("create or replace function public.handle_new_user"),
      migration.indexOf("-- Trigger functions")
    );

    expect(handleNewUser).toContain("'client'::public.app_role");
    expect(handleNewUser).not.toContain("requested_role");
    expect(handleNewUser).not.toContain("raw_user_meta_data ->> 'role'");
    expect(migration).toContain(
      'drop policy if exists "Users can update their own profile"'
    );
    expect(migration).toContain(
      'drop policy if exists "Global coordinators can create organizations"'
    );
    expect(migration).toContain(
      'drop policy if exists "Drivers can update their own operational status"'
    );
    expect(migration).toContain(
      'drop policy if exists "Clients can create their transfers"'
    );
    expect(migration).toContain(
      'drop policy if exists "Clients can cancel eligible transfers"'
    );
  });

  it("requires an active shift for driver writes and lifecycle transitions", () => {
    const migration = readProjectFile(
      "supabase/migrations/20260729105513_web_security_hardening.sql"
    );

    expect(migration).toContain(
      "create or replace function public.has_active_driver_shift"
    );
    expect(migration).toContain(
      'create policy "On-shift drivers can insert their own locations"'
    );
    expect(migration).toContain(
      'create policy "On-shift drivers can update their own locations"'
    );
    expect(migration).toContain("active_driver_shift_required");
    expect(migration).toContain("driver_location_timestamp_in_future");
  });

  it("makes access-link consumption atomic and service-role only", () => {
    const migration = readProjectFile(
      "supabase/migrations/20260729105513_web_security_hardening.sql"
    );
    const invitations = readProjectFile("src/features/invitations/server.ts");

    expect(migration).toContain(
      "create or replace function public.consume_client_access_link"
    );
    expect(migration).toContain("for update;");
    expect(migration).toContain("use_count = use_count + 1");
    expect(migration).toContain(
      "revoke all on function public.consume_client_access_link(uuid, uuid)"
    );
    expect(migration).toContain("to service_role;");
    expect(invitations).toContain('"consume_client_access_link"');
    expect(invitations).toContain('if (result !== "accepted")');
  });

  it("limits incidents and client timeline data to safe event-scoped records", () => {
    const migration = readProjectFile(
      "supabase/migrations/20260729105513_web_security_hardening.sql"
    );

    expect(migration).toContain(
      'create policy "Coordinators and owning drivers can read incidents"'
    );
    expect(migration).toContain(
      "transfer.assigned_driver_id = incidents.driver_id"
    );
    expect(migration).toContain(
      'create policy "Involved users can read safe transfer events"'
    );
    expect(migration).not.toContain("'assignment_attention_required'");
    expect(migration).not.toContain("'coordinator_intervention'");
  });
});
