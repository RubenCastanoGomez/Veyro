import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(path: string) {
  return readFileSync(join(root, path), "utf8");
}

describe("automatic assignment integration", () => {
  it("runs automatically after client transfer creation", () => {
    const actions = read("src/features/operations/actions.ts");

    expect(actions).toContain("assignTransferAutomatically({");
    expect(actions).toContain('source: "transfer_created"');
    expect(actions).toContain("transferRequestedNeedsAttention");
    expect(actions).toContain("transferInvalidLocations");
  });

  it("uses active memberships and current driver locations", () => {
    const service = read("src/features/operations/automatic-assignment.ts");

    expect(service).toContain('.from("event_memberships")');
    expect(service).toContain('.eq("status", "active")');
    expect(service).toContain('.from("driver_locations")');
    expect(service).toContain("currentLocationByDriver");
  });

  it("selects traffic-aware TomTom routing only from server configuration", () => {
    const service = read("src/features/operations/routing-provider-server.ts");
    const env = read("src/config/env.ts");
    const example = read(".env.example");

    expect(service).toContain("createTomTomRoutingProvider");
    expect(service).toContain("env.TOMTOM_ROUTING_API_KEY");
    expect(env).toContain('z.enum(["haversine", "tomtom"])');
    expect(env).toContain('.default("tomtom")');
    expect(example).toContain("ROUTING_PROVIDER=tomtom");
    expect(example).toContain("TOMTOM_ROUTING_API_KEY=");
    expect(example).not.toContain("NEXT_PUBLIC_TOMTOM");
  });

  it("persists the decision and claims it through the atomic RPC", () => {
    const service = read("src/features/operations/automatic-assignment.ts");
    const migration = read(
      "supabase/migrations/20260714170000_intelligent_transfer_assignment.sql"
    );

    expect(service).toContain('"claim_automatic_transfer_assignment"');
    expect(service).toContain("buildCandidateMetadata");
    expect(migration).toContain("pg_advisory_xact_lock");
    expect(migration).toContain("for update");
    expect(migration).toContain("assigned_driver_id is not null");
    expect(migration).toContain("recorded_at >= now() - interval '10 minutes'");
    expect(migration).toContain("status = 'assigned'");
    expect(migration).toContain("to service_role");
    expect(migration).toContain("from public, anon, authenticated");
  });

  it("keeps manual assignment and exposes the automatic explanation", () => {
    const actions = read("src/features/operations/actions.ts");
    const page = read(
      "app/(coordinator)/coordinator/transfers/[transferId]/page.tsx"
    );

    expect(actions).toContain("manualAssignTransferAction");
    expect(page).toContain("assignmentExplanation");
    expect(page).toContain("assignment.score");
    expect(page).toContain("routing_distance_meters");
  });

  it("does not render invalid automatic metrics for legacy transfers", () => {
    const page = read(
      "app/(coordinator)/coordinator/transfers/[transferId]/page.tsx"
    );

    expect(page).toContain("Number.isFinite(transfer.assignment_score)");
    expect(page).toContain("Number.isFinite(transfer.routing_distance_meters)");
    expect(page).toContain(
      "Number.isFinite(transfer.routing_duration_seconds)"
    );
    expect(page).toContain("assignmentScore !== null");
  });

  it("keeps airport flight context visible to the assigned driver", () => {
    const dashboard = read("app/(driver)/driver/dashboard/page.tsx");
    const transfers = read("app/(driver)/driver/transfers/page.tsx");

    for (const source of [dashboard, transfers]) {
      expect(source).toContain("flight_number");
      expect(source).toContain("flight_scheduled_arrival");
      expect(source).toContain("flight_terminal");
    }
  });

  it("marks missing event-scoped coordinates for attention", () => {
    const service = read("src/features/operations/automatic-assignment.ts");
    const guards = read("src/lib/assignment-engine/guards.ts");

    expect(service).toContain("getCoordinateFailureReason");
    expect(guards).toContain("pickup_missing_coordinates");
    expect(guards).toContain("dropoff_missing_coordinates");
    expect(service).toContain('.eq("event_id", eventId)');
  });
});
