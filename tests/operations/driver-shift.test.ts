import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  buildDriverShiftMetrics,
  getEventDayBounds,
  type DriverShiftMetricInput
} from "@/features/operations/driver-shifts";

const root = process.cwd();

function readProjectFile(path: string) {
  return readFileSync(join(root, path), "utf8");
}

function shift(
  overrides: Partial<DriverShiftMetricInput> = {}
): DriverShiftMetricInput {
  return {
    driverId: "driver-1",
    endedAt: null,
    id: "shift-1",
    startedAt: "2026-07-21T07:00:00.000Z",
    status: "active",
    ...overrides
  };
}

describe("driver shift flow", () => {
  it("shows the persisted active shift and off-shift state", () => {
    const component = readProjectFile(
      "src/features/operations/components/driver-shift-controls.tsx"
    );

    expect(component).toContain('currentShift?.status === "active"');
    expect(component).toContain("driver.startShift");
    expect(component).toContain("driver.offShift");
    expect(component).toContain("driver.shiftActiveSince");
    expect(component).toContain("formatDuration(currentShift?.started_at");
  });

  it("uses server-resolved identity and idempotent database functions", () => {
    const actions = readProjectFile("src/features/operations/actions.ts");

    expect(actions).toContain("getAuthorizedCurrentDriver");
    expect(actions).toContain('rpc("start_driver_shift"');
    expect(actions).toContain('rpc("end_driver_shift"');
    expect(actions).toContain("activeDriverTransferStatuses");
    expect(actions).not.toContain(
      "startShiftAction(input: unknown): Promise<ActionResult>"
    );
    expect(actions).not.toContain(
      "endShiftAction(input: unknown): Promise<ActionResult>"
    );
  });

  it("creates a protected shift model with one active row per event and driver", () => {
    const migration = readProjectFile(
      "supabase/migrations/20260721170000_driver_work_shifts.sql"
    );

    expect(migration).toContain(
      "create table if not exists public.driver_shifts"
    );
    expect(migration).toContain(
      "create unique index if not exists driver_shifts_one_active_per_driver_event"
    );
    expect(migration).toContain("where status = 'active'");
    expect(migration).toContain(
      "alter table public.driver_shifts enable row level security"
    );
    expect(migration).toContain(
      'create policy "Drivers can read their own shifts"'
    );
    expect(migration).toContain(
      'create policy "Event coordinators can read driver shifts"'
    );
    expect(migration).toContain(
      "grant select on table public.driver_shifts to authenticated"
    );
    expect(migration).not.toContain(
      "grant insert on table public.driver_shifts"
    );
    expect(migration).not.toContain(
      "grant update on table public.driver_shifts"
    );
  });

  it("keeps start and end idempotent and blocks ending during an active transfer", () => {
    const migration = readProjectFile(
      "supabase/migrations/20260721170000_driver_work_shifts.sql"
    );

    expect(migration).toContain(
      "create or replace function public.start_driver_shift"
    );
    expect(migration).toContain("when unique_violation then");
    expect(migration).toContain(
      "create or replace function public.end_driver_shift"
    );
    expect(migration).toContain("raise exception 'active_transfer_exists'");
    expect(migration).toContain("raise exception 'no_active_shift'");
    expect(migration).toContain("status = 'completed'");
    expect(migration).toContain("duration_seconds = greatest(");
  });

  it("protects assignment, nearby counts and realtime with active shifts", () => {
    const assignment = readProjectFile(
      "src/features/operations/automatic-assignment.ts"
    );
    const clientStatus = readProjectFile(
      "src/features/operations/client-transfer-live-status-server.ts"
    );
    const realtime = readProjectFile(
      "src/components/realtime/realtime-refresh.tsx"
    );
    const migration = readProjectFile(
      "supabase/migrations/20260721170000_driver_work_shifts.sql"
    );

    expect(assignment).toContain('.from("driver_shifts")');
    expect(assignment).toContain("activeShiftByDriverId.has(driver.id)");
    expect(clientStatus).toContain('.from("driver_shifts")');
    expect(clientStatus).toContain("activeShiftByDriverId.get(driver.id)");
    expect(realtime).toContain('"driver_shifts"');
    expect(migration).toContain("from public.driver_shifts shift");
    expect(migration).toContain(
      "alter publication supabase_realtime add table public.driver_shifts"
    );
  });
});

describe("driver shift metrics", () => {
  const now = new Date("2026-07-21T12:00:00.000Z");

  it("calculates event-local day bounds", () => {
    const bounds = getEventDayBounds(now, "Europe/Madrid");

    expect(bounds.start.toISOString()).toBe("2026-07-20T22:00:00.000Z");
    expect(bounds.end.toISOString()).toBe("2026-07-21T22:00:00.000Z");
  });

  it("calculates active, off-shift and worked-hour metrics", () => {
    const metrics = buildDriverShiftMetrics({
      driverLabels: new Map([
        ["driver-1", "Driver One"],
        ["driver-2", "Driver Two"]
      ]),
      driversCount: 3,
      now,
      shifts: [
        shift(),
        shift({
          driverId: "driver-2",
          endedAt: "2026-07-21T11:00:00.000Z",
          id: "shift-2",
          startedAt: "2026-07-21T09:00:00.000Z",
          status: "completed"
        })
      ],
      timeZone: "Europe/Madrid"
    });

    expect(metrics.activeShiftsCount).toBe(1);
    expect(metrics.driversOnShiftCount).toBe(1);
    expect(metrics.driversOffShiftCount).toBe(2);
    expect(metrics.totalDriverHoursToday).toBe(7);
    expect(metrics.averageShiftDurationTodaySeconds).toBe(7200);
    expect(metrics.longestActiveShiftSeconds).toBe(18_000);
    expect(metrics.recentShifts[0]).toEqual(
      expect.objectContaining({
        driverLabel: "Driver Two",
        durationSeconds: 7200
      })
    );
  });

  it("counts the portion worked today when a shift crosses midnight", () => {
    const metrics = buildDriverShiftMetrics({
      driverLabels: new Map(),
      driversCount: 1,
      now,
      shifts: [
        shift({
          startedAt: "2026-07-20T20:00:00.000Z"
        })
      ],
      timeZone: "Europe/Madrid"
    });

    expect(metrics.totalDriverHoursToday).toBe(14);
  });
});
