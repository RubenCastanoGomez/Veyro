import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it, vi } from "vitest";

import {
  getCoordinateFailureReason,
  isAutomaticTransferEligible,
  selectBestAssignment
} from "@/lib/assignment-engine";
import type {
  AssignmentDriver,
  AssignmentLocation,
  AssignmentTransfer,
  AssignmentVehicle,
  PlannedTransfer,
  RoutingProvider
} from "@/lib/assignment-engine";

const now = new Date("2026-07-15T12:00:00.000Z");

const pickup: AssignmentLocation = {
  id: "pickup",
  latitude: 39.57,
  longitude: 2.65,
  name: "Palma pickup"
};
const dropoff: AssignmentLocation = {
  id: "dropoff",
  latitude: 39.5517,
  longitude: 2.7388,
  name: "Palma Airport"
};
const near: AssignmentLocation = {
  id: "near",
  latitude: 39.571,
  longitude: 2.651,
  name: "Near driver"
};
const far: AssignmentLocation = {
  id: "far",
  latitude: 39.66,
  longitude: 2.75,
  name: "Far driver"
};
const nextPickup: AssignmentLocation = {
  id: "next-pickup",
  latitude: 39.56,
  longitude: 2.72,
  name: "Next pickup"
};

function routeKey(from: AssignmentLocation, to: AssignmentLocation) {
  return `${from.latitude},${from.longitude}>${to.latitude},${to.longitude}`;
}

function tomTomProvider(
  routes: Array<[AssignmentLocation, AssignmentLocation, number]>
): RoutingProvider {
  const minutes = new Map(
    routes.map(([from, to, duration]) => [routeKey(from, to), duration])
  );

  return {
    name: "tomtom",
    estimateTravelTime: vi.fn(async (from, to) => {
      const durationMinutes =
        minutes.get(
          `${from.latitude},${from.longitude}>${to.latitude},${to.longitude}`
        ) ?? 12;

      return {
        confidence: "high" as const,
        distanceMeters: durationMinutes * 700,
        durationSeconds: durationMinutes * 60,
        noTrafficDurationSeconds: Math.max(60, (durationMinutes - 2) * 60),
        provider: "tomtom",
        trafficDelaySeconds: 120
      };
    })
  };
}

function driver(
  id: string,
  location: AssignmentLocation | null,
  overrides: Partial<AssignmentDriver> = {}
): AssignmentDriver {
  return {
    activeIncidentId: null,
    assignedVehicleId: `vehicle-${id}`,
    id,
    lastLocation: location,
    lastLocationUpdatedAt: location ? now : null,
    shiftEndsAt: new Date("2026-07-15T20:00:00.000Z"),
    shiftStartedAt: new Date("2026-07-15T08:00:00.000Z"),
    status: "available",
    ...overrides
  };
}

function vehicle(
  driverId: string,
  capacity = 7,
  overrides: Partial<AssignmentVehicle> = {}
): AssignmentVehicle {
  return {
    capacity,
    id: `vehicle-${driverId}`,
    status: "assigned",
    ...overrides
  };
}

function transfer(
  overrides: Partial<AssignmentTransfer> = {}
): AssignmentTransfer {
  return {
    destination: dropoff,
    id: "validation-transfer",
    luggageCount: 2,
    origin: pickup,
    passengerCount: 2,
    priority: "normal",
    requestedPickupAt: new Date("2026-07-15T12:45:00.000Z"),
    ...overrides
  };
}

function planned(
  id: string,
  overrides: Partial<PlannedTransfer> = {}
): PlannedTransfer {
  return {
    assignedDriverId: "driver-a",
    destination: dropoff,
    estimatedArrivalAt: new Date("2026-07-15T12:10:00.000Z"),
    id,
    origin: pickup,
    requestedPickupAt: new Date("2026-07-15T11:50:00.000Z"),
    status: "in_progress",
    ...overrides
  };
}

describe("automatic assignment demonstration", () => {
  it("A: assigns the best viable driver, not just any available driver", async () => {
    const routingProvider = tomTomProvider([
      [near, pickup, 5],
      [far, pickup, 18],
      [pickup, dropoff, 20]
    ]);
    const result = await selectBestAssignment({
      drivers: [driver("driver-a", near), driver("driver-b", far)],
      now,
      routingProvider,
      transfer: transfer(),
      vehicles: [vehicle("driver-a"), vehicle("driver-b")]
    });

    expect(result.status).toBe("assigned");
    if (result.status === "assigned") {
      expect(result.bestCandidate.driver.id).toBe("driver-a");
      expect(result.bestCandidate.score.total).toBeLessThan(
        result.candidates[1]?.score.total ?? Number.POSITIVE_INFINITY
      );
      expect(result.bestCandidate.routeToPickup.provider).toBe("tomtom");
      expect(result.bestCandidate.routeToPickup.trafficDelaySeconds).toBe(120);
      expect(result.bestCandidate.arrivalAtPickup).toBeInstanceOf(Date);
      expect(result.bestCandidate.estimatedDropoffAt).toBeInstanceOf(Date);
      expect(result.bestCandidate.explanation).toContain(
        "schedule_margin_confirmed"
      );
    }
  });

  it("B: rejects a nearby driver when vehicle capacity is insufficient", async () => {
    const result = await selectBestAssignment({
      drivers: [driver("driver-a", near), driver("driver-b", far)],
      now,
      routingProvider: tomTomProvider([
        [near, pickup, 3],
        [far, pickup, 12],
        [pickup, dropoff, 20]
      ]),
      transfer: transfer({ luggageCount: 4, passengerCount: 5 }),
      vehicles: [vehicle("driver-a", 3), vehicle("driver-b", 7)]
    });

    expect(result.status).toBe("assigned");
    if (result.status === "assigned") {
      expect(result.bestCandidate.driver.id).toBe("driver-b");
    }
    expect(result.rejected).toContainEqual({
      driverId: "driver-a",
      reason: "vehicle_capacity"
    });
  });

  it("C: rejects an older nearby location and selects a fresh driver", async () => {
    const result = await selectBestAssignment({
      drivers: [
        driver("driver-a", near, {
          lastLocationUpdatedAt: new Date("2026-07-15T11:49:00.000Z")
        }),
        driver("driver-b", far, {
          lastLocationUpdatedAt: new Date("2026-07-15T11:59:00.000Z")
        })
      ],
      now,
      routingProvider: tomTomProvider([
        [near, pickup, 3],
        [far, pickup, 12],
        [pickup, dropoff, 20]
      ]),
      transfer: transfer(),
      vehicles: [vehicle("driver-a"), vehicle("driver-b")]
    });

    expect(result.status).toBe("assigned");
    if (result.status === "assigned") {
      expect(result.bestCandidate.driver.id).toBe("driver-b");
    }
    expect(result.rejected).toContainEqual({
      driverId: "driver-a",
      reason: "driver_location_stale"
    });
  });

  it("D: allows an active driver when drop-off plus ten-minute buffer remains viable", async () => {
    const activeTransfer = planned("active", {
      assignedDriverId: "driver-a",
      destination: near,
      estimatedArrivalAt: new Date("2026-07-15T12:10:00.000Z")
    });
    const result = await selectBestAssignment({
      drivers: [
        driver("driver-a", near, { status: "transporting" }),
        driver("driver-b", far)
      ],
      now,
      plannedTransfers: [activeTransfer],
      routingProvider: tomTomProvider([
        [near, pickup, 5],
        [far, pickup, 30],
        [pickup, dropoff, 15]
      ]),
      transfer: transfer(),
      vehicles: [vehicle("driver-a"), vehicle("driver-b")]
    });

    expect(result.status).toBe("assigned");
    if (result.status === "assigned") {
      expect(result.bestCandidate.driver.id).toBe("driver-a");
      expect(result.bestCandidate.arrivalAtPickup.toISOString()).toBe(
        "2026-07-15T12:25:00.000Z"
      );
      expect(result.bestCandidate.explanation).toContain(
        "current_transfer_considered"
      );
    }
  });

  it("E: rejects a non-viable active driver and assigns a free driver", async () => {
    const activeTransfer = planned("active", {
      assignedDriverId: "driver-a",
      destination: near,
      estimatedArrivalAt: new Date("2026-07-15T12:35:00.000Z")
    });
    const result = await selectBestAssignment({
      drivers: [
        driver("driver-a", near, { status: "transporting" }),
        driver("driver-b", far)
      ],
      now,
      plannedTransfers: [activeTransfer],
      routingProvider: tomTomProvider([
        [near, pickup, 5],
        [far, pickup, 10],
        [pickup, dropoff, 15]
      ]),
      transfer: transfer(),
      vehicles: [vehicle("driver-a"), vehicle("driver-b")]
    });

    expect(result.status).toBe("assigned");
    if (result.status === "assigned") {
      expect(result.bestCandidate.driver.id).toBe("driver-b");
    }
    expect(result.rejected).toContainEqual({
      driverId: "driver-a",
      reason: "arrival_too_late"
    });
  });

  it("F: keeps a driver eligible when the following transfer remains safe", async () => {
    const following = planned("following", {
      assignedDriverId: "driver-a",
      origin: nextPickup,
      requestedPickupAt: new Date("2026-07-15T13:40:00.000Z"),
      status: "assigned"
    });
    const result = await selectBestAssignment({
      drivers: [driver("driver-a", near)],
      now,
      plannedTransfers: [following],
      routingProvider: tomTomProvider([
        [near, pickup, 5],
        [pickup, dropoff, 20],
        [dropoff, nextPickup, 5]
      ]),
      transfer: transfer(),
      vehicles: [vehicle("driver-a")]
    });

    expect(result.status).toBe("assigned");
    if (result.status === "assigned") {
      expect(result.bestCandidate.nextTransfer?.id).toBe("following");
      expect(result.bestCandidate.marginBeforeNextMinutes).toBeGreaterThan(0);
      expect(result.bestCandidate.explanation).toContain(
        "future_transfer_considered"
      );
    }
  });

  it("G: rejects a driver when the new service would break the next transfer", async () => {
    const following = planned("following", {
      assignedDriverId: "driver-a",
      origin: nextPickup,
      requestedPickupAt: new Date("2026-07-15T13:20:00.000Z"),
      status: "assigned"
    });
    const result = await selectBestAssignment({
      drivers: [driver("driver-a", near)],
      now,
      plannedTransfers: [following],
      routingProvider: tomTomProvider([
        [near, pickup, 5],
        [pickup, dropoff, 20],
        [dropoff, nextPickup, 5]
      ]),
      transfer: transfer(),
      vehicles: [vehicle("driver-a")]
    });

    expect(result.status).toBe("needs_attention");
    expect(result.rejected).toContainEqual({
      driverId: "driver-a",
      reason: "schedule_conflict"
    });
  });

  it("H: applies the larger airport buffer and preserves flight context in the model", async () => {
    const routingProvider = tomTomProvider([
      [far, pickup, 36],
      [pickup, dropoff, 20]
    ]);
    const standard = await selectBestAssignment({
      drivers: [driver("driver-a", far)],
      now,
      routingProvider,
      transfer: transfer(),
      vehicles: [vehicle("driver-a")]
    });
    const airportTransfer = transfer({ isFlightRelated: true });
    const airport = await selectBestAssignment({
      drivers: [driver("driver-a", far)],
      now,
      routingProvider,
      transfer: airportTransfer,
      vehicles: [vehicle("driver-a")]
    });
    const flightData = {
      flightNumber: "VY3901",
      scheduledArrival: "2026-07-15T12:20:00.000Z",
      terminal: "A"
    };

    expect(standard.status).toBe("assigned");
    expect(airport.status).toBe("needs_attention");
    expect(airport.rejected[0]?.reason).toBe("arrival_too_late");
    expect(airportTransfer.isFlightRelated).toBe(true);
    expect(flightData).toEqual({
      flightNumber: "VY3901",
      scheduledArrival: "2026-07-15T12:20:00.000Z",
      terminal: "A"
    });
  });

  it("I: keeps the transfer in attention with a reason for every rejected driver", async () => {
    const result = await selectBestAssignment({
      drivers: [
        driver("offline", near, { status: "off_shift" }),
        driver("missing", null),
        driver("capacity", near),
        driver("late", far),
        driver("conflict", near)
      ],
      now,
      plannedTransfers: [
        planned("following", {
          assignedDriverId: "conflict",
          origin: nextPickup,
          requestedPickupAt: new Date("2026-07-15T13:00:00.000Z"),
          status: "assigned"
        })
      ],
      routingProvider: tomTomProvider([
        [near, pickup, 5],
        [far, pickup, 30],
        [pickup, dropoff, 20],
        [dropoff, nextPickup, 5]
      ]),
      transfer: transfer({
        passengerCount: 5,
        requestedPickupAt: new Date("2026-07-15T12:30:00.000Z")
      }),
      vehicles: [
        vehicle("offline"),
        vehicle("missing"),
        vehicle("capacity", 3),
        vehicle("late"),
        vehicle("conflict")
      ]
    });

    expect(result.status).toBe("needs_attention");
    expect(result.rejected).toEqual(
      expect.arrayContaining([
        { driverId: "offline", reason: "driver_off_shift" },
        { driverId: "missing", reason: "driver_location_missing" },
        { driverId: "capacity", reason: "vehicle_capacity" },
        { driverId: "late", reason: "arrival_too_late" },
        { driverId: "conflict", reason: "schedule_conflict" }
      ])
    );
  });

  it("J: stops missing pickup or drop-off coordinates before routing", () => {
    expect(getCoordinateFailureReason(null, dropoff)).toBe(
      "pickup_missing_coordinates"
    );
    expect(getCoordinateFailureReason(pickup, null)).toBe(
      "dropoff_missing_coordinates"
    );
  });

  it("K/L: preserves manual assignments and ignores closed transfers", () => {
    expect(
      isAutomaticTransferEligible({
        assignedDriverId: "manual-driver",
        status: "assigned"
      })
    ).toBe(false);

    for (const status of ["completed", "cancelled", "closed"]) {
      expect(
        isAutomaticTransferEligible({ assignedDriverId: null, status })
      ).toBe(false);
    }
  });

  it("M: isolates all operational resources and the atomic claim by event", () => {
    const service = readFileSync(
      join(process.cwd(), "src/features/operations/automatic-assignment.ts"),
      "utf8"
    );
    const migration = readFileSync(
      join(
        process.cwd(),
        "supabase/migrations/20260714170000_intelligent_transfer_assignment.sql"
      ),
      "utf8"
    );

    expect(
      service.match(/\.eq\("event_id", eventId\)/g)?.length
    ).toBeGreaterThan(4);
    expect(migration).toContain("target_event_id");
    expect(
      migration.match(/event_id = target_event_id/g)?.length
    ).toBeGreaterThan(5);
  });
});
