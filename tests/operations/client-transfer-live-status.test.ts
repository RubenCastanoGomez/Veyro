import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it, vi } from "vitest";

import {
  calculateAssignedDriverEta,
  countNearbyAvailableDrivers,
  type NearbyDriverCandidate
} from "@/features/operations/client-transfer-live-status-shared";
import type { RoutingProvider } from "@/lib/assignment-engine";

const root = process.cwd();
const now = new Date("2027-06-18T10:00:00.000Z");
const pickup = { latitude: 39.5696, longitude: 2.6502 };

function read(path: string) {
  return readFileSync(join(root, path), "utf8");
}

function candidate(
  overrides: Partial<NearbyDriverCandidate> = {}
): NearbyDriverCandidate {
  return {
    activeIncidentId: null,
    activeMembership: true,
    driverId: "driver-a",
    eventId: "event-a",
    location: {
      latitude: 39.5697,
      longitude: 2.6502,
      recordedAt: new Date("2027-06-18T09:59:00.000Z")
    },
    shiftEndsAt: new Date("2027-06-18T18:00:00.000Z"),
    shiftStartedAt: new Date("2027-06-18T08:00:00.000Z"),
    status: "available",
    vehicle: {
      capacity: 4,
      currentDriverId: "driver-a",
      eventId: "event-a",
      status: "assigned"
    },
    ...overrides
  };
}

describe("client transfer live status", () => {
  it("counts only eligible drivers inside the configured 50 metre radius", () => {
    const candidates = [
      candidate(),
      candidate({
        driverId: "outside",
        location: {
          latitude: 39.5706,
          longitude: 2.6502,
          recordedAt: new Date("2027-06-18T09:59:00.000Z")
        }
      }),
      candidate({ driverId: "offline", status: "offline" }),
      candidate({
        driverId: "stale",
        location: {
          latitude: 39.5697,
          longitude: 2.6502,
          recordedAt: new Date("2027-06-18T09:40:00.000Z")
        }
      }),
      candidate({ driverId: "other-event", eventId: "event-b" }),
      candidate({
        driverId: "small-vehicle",
        vehicle: {
          capacity: 2,
          currentDriverId: "small-vehicle",
          eventId: "event-a",
          status: "assigned"
        }
      })
    ];

    expect(
      countNearbyAvailableDrivers({
        candidates,
        eventId: "event-a",
        freshnessMinutes: 10,
        now,
        pickup,
        radiusKm: 0.05,
        requiredCapacity: 3
      })
    ).toBe(1);
  });

  it("counts standby drivers with an active shift and compatible vehicle", () => {
    expect(
      countNearbyAvailableDrivers({
        candidates: [candidate({ status: "standby" })],
        eventId: "event-a",
        freshnessMinutes: 10,
        now,
        pickup,
        radiusKm: 0.05,
        requiredCapacity: 2
      })
    ).toBe(1);
  });

  it("returns unavailable instead of failing when pickup has no coordinates", () => {
    expect(
      countNearbyAvailableDrivers({
        candidates: [candidate()],
        eventId: "event-a",
        freshnessMinutes: 10,
        now,
        pickup: null,
        radiusKm: 0.05,
        requiredCapacity: 2
      })
    ).toBeNull();
  });

  it("calculates assigned-driver ETA through the injected routing provider", async () => {
    const estimateTravelTime = vi.fn().mockResolvedValue({
      confidence: "high",
      distanceMeters: 2800,
      durationSeconds: 480,
      provider: "mock-tomtom"
    });
    const provider: RoutingProvider = {
      estimateTravelTime,
      name: "mock-tomtom"
    };

    const eta = await calculateAssignedDriverEta({
      driverAssigned: true,
      driverLocation: { latitude: 39.55, longitude: 2.63 },
      driverReady: false,
      now,
      pickup,
      provider
    });

    expect(estimateTravelTime).toHaveBeenCalledWith(
      { latitude: 39.55, longitude: 2.63 },
      pickup,
      { departureAt: now }
    );
    expect(eta).toEqual({
      arrivalAt: "2027-06-18T10:08:00.000Z",
      minutes: 8,
      state: "available"
    });
  });

  it("returns controlled ETA states without unnecessary routing calls", async () => {
    const estimateTravelTime = vi.fn();
    const provider: RoutingProvider = {
      estimateTravelTime,
      name: "mock"
    };

    await expect(
      calculateAssignedDriverEta({
        driverAssigned: false,
        driverLocation: null,
        driverReady: false,
        pickup,
        provider
      })
    ).resolves.toMatchObject({ state: "driver_not_assigned" });
    await expect(
      calculateAssignedDriverEta({
        driverAssigned: true,
        driverLocation: null,
        driverReady: false,
        pickup,
        provider
      })
    ).resolves.toMatchObject({ state: "driver_location_unavailable" });
    await expect(
      calculateAssignedDriverEta({
        driverAssigned: true,
        driverLocation: pickup,
        driverReady: true,
        pickup,
        provider
      })
    ).resolves.toMatchObject({ state: "driver_ready" });
    expect(estimateTravelTime).not.toHaveBeenCalled();
  });

  it("keeps driver locations server-side and scopes every request to its client", () => {
    const service = read(
      "src/features/operations/client-transfer-live-status-server.ts"
    );
    const route = read(
      "app/api/client/transfers/[transferId]/live-status/route.ts"
    );
    const component = read(
      "src/features/operations/components/client-transfer-live-status-card.tsx"
    );

    expect(service).toContain('access?.role !== "client"');
    expect(service).toContain('.eq("client_id", user.id)');
    expect(service).toContain('.eq("event_id", eventId)');
    expect(service).toContain('.from("driver_locations")');
    expect(service).toContain("checkRateLimit");
    expect(service).toContain("nearbyAvailableDriversCount");
    expect(service).not.toContain("nearbyDrivers:");
    expect(route).toContain("privateJsonResponse");
    expect(read("src/lib/security/private-response.ts")).toContain(
      '"Cache-Control": "private, no-store"'
    );
    expect(component).toContain("refreshIntervalMs = 30_000");
    expect(component).not.toContain("TOMTOM_API_KEY");
    expect(component).not.toContain("driver_locations");
  });

  it("records arrival atomically and claims one client notification", () => {
    const migration = read(
      "supabase/migrations/20260716140000_client_transfer_live_status.sql"
    );
    const action = read("src/features/operations/driver-arrival.ts");
    const dispatcher = read("src/features/operations/actions.ts");

    expect(migration).toContain("for update");
    expect(migration).toContain("current_transfer.status = 'driver_arrived'");
    expect(migration).toContain("return current_transfer");
    expect(migration).toContain("driver_arrived_at");
    expect(migration).toContain("client_driver_ready_notification_status");
    expect(migration).toContain("active_driver_membership_required");
    expect(action).toContain('.eq("assigned_driver_id", driver.id)');
    expect(action).toContain(
      '.eq("client_driver_ready_notification_status", "pending")'
    );
    expect(action).toContain(
      'client_driver_ready_notification_status: "sending"'
    );
    expect(dispatcher).toContain('parsed.data.nextStatus === "driver_arrived"');
  });
});
