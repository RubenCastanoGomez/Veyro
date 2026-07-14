import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const root = process.cwd();
const actionSource = readFileSync(
  join(root, "src/features/operations/actions.ts"),
  "utf8"
);
const migrationSource = readFileSync(
  join(root, "supabase/migrations/20260714150000_driver_current_locations.sql"),
  "utf8"
);
const realtimeSource = readFileSync(
  join(root, "src/components/realtime/realtime-refresh.tsx"),
  "utf8"
);
const seedSource = readFileSync(join(root, "scripts/seed-demo.mjs"), "utf8");

function getFunctionSource(name: string, nextName: string) {
  return actionSource.slice(
    actionSource.indexOf(`export async function ${name}`),
    actionSource.indexOf(`export async function ${nextName}`)
  );
}

describe("current driver location persistence", () => {
  it("upserts current location by event and driver", () => {
    const source = getFunctionSource(
      "updateDriverLocationAction",
      "createIncidentAction"
    );

    expect(source).toContain('.from("driver_locations").upsert(');
    expect(source).toContain('onConflict: "event_id,driver_id"');
    expect(source).not.toContain('.from("driver_locations").insert(');
    expect(source).toContain("event_id: activeEventId");
    expect(source).toContain("driver_id: driver.id");
  });

  it("derives event and driver identity from the authenticated context", () => {
    const source = getFunctionSource(
      "updateDriverLocationAction",
      "createIncidentAction"
    );

    expect(source).toContain("getActiveEventIdFromCookie()");
    expect(source).toContain("getEventAccessForUser(userId, activeEventId)");
    expect(source).toContain('eventAccess.role !== "driver"');
    expect(source).toContain("driver.id !== parsed.data.driverId");
  });

  it("deduplicates existing rows before enforcing one row per pair", () => {
    expect(migrationSource).toContain("partition by event_id, driver_id");
    expect(migrationSource).toContain(
      "order by recorded_at desc, updated_at desc, created_at desc, id desc"
    );
    expect(migrationSource).toContain("ranked_locations.row_number > 1");
    expect(migrationSource).toMatch(/unique\s*\(event_id, driver_id\)/i);
  });

  it("rejects stale updates and invalid coordinates at database level", () => {
    expect(migrationSource).toContain(
      "if new.recorded_at < old.recorded_at then"
    );
    expect(migrationSource).toContain("check (latitude between -90 and 90)");
    expect(migrationSource).toContain("check (longitude between -180 and 180)");
    expect(migrationSource).toContain(
      "accuracy_meters is null or accuracy_meters between 0 and 100000"
    );
    expect(migrationSource).toContain(
      "Driver location identity cannot be changed."
    );
  });

  it("allows active drivers to insert, update, and read only their own row", () => {
    expect(migrationSource).toContain("event_memberships.status = 'active'");
    expect(migrationSource).toContain("event_memberships.role = 'driver'");
    expect(migrationSource).toContain("for update");
    expect(migrationSource).toContain(
      "with check (public.is_driver_for_event(event_id, driver_id))"
    );
    expect(migrationSource).toContain("for select");
  });

  it("keeps realtime responsive to both initial inserts and later updates", () => {
    expect(realtimeSource).toContain('event: "*"');
    expect(realtimeSource).toContain('"driver_locations"');
    expect(realtimeSource).toContain("event_id=eq.${eventId}");
  });

  it("seeds current locations idempotently by event and driver", () => {
    expect(seedSource).toMatch(
      /upsert\(\s*"driver_locations",[\s\S]*?"event_id,driver_id"\s*\)/
    );
    expect(seedSource).not.toMatch(/deleteWhereIn\(\s*"driver_locations"/);
  });
});
