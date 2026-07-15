import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  getLiveRouteStage,
  getLiveRouteTarget,
  selectCurrentLiveRouteTransfer
} from "@/features/operations/live-route-shared";

const root = process.cwd();

function readProjectFile(path: string) {
  return readFileSync(join(root, path), "utf8");
}

describe("live driver route", () => {
  it("routes pickup stages to the origin and service stages to the destination", () => {
    expect(getLiveRouteStage("confirmed")).toBe("to_pickup");
    expect(getLiveRouteTarget("driver_en_route", "origin", "destination")).toBe(
      "origin"
    );
    expect(getLiveRouteStage("passenger_on_board")).toBe("to_dropoff");
    expect(getLiveRouteTarget("in_progress", "origin", "destination")).toBe(
      "destination"
    );
    expect(getLiveRouteStage("completed")).toBeNull();
  });

  it("prefers the operationally active transfer over a future assignment", () => {
    const selected = selectCurrentLiveRouteTransfer([
      {
        id: "future",
        requestedPickupAt: "2026-07-15T16:00:00.000Z",
        status: "assigned" as const
      },
      {
        id: "current",
        requestedPickupAt: "2026-07-15T12:00:00.000Z",
        status: "passenger_on_board" as const
      }
    ]);

    expect(selected?.id).toBe("current");
  });

  it("keeps route lookup server-side, event-scoped and rate limited", () => {
    const server = readProjectFile(
      "src/features/operations/live-route-server.ts"
    );
    const endpoint = readProjectFile("app/api/routing/driver-route/route.ts");

    expect(server).toContain("getActiveEventIdFromCookie");
    expect(server).toContain('access?.role !== "coordinator"');
    expect(server).toContain("key: `live-route:${eventId}:${user.id}`");
    expect(server).toContain('.eq("event_id", eventId)');
    expect(server).toContain('.eq("assigned_driver_id", driverId)');
    expect(server).toContain("getRouteGeometry(from, target)");
    expect(server).not.toContain("NEXT_PUBLIC_TOMTOM");
    expect(endpoint).toContain('export const dynamic = "force-dynamic"');
  });
});
