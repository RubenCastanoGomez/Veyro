import { describe, expect, it } from "vitest";

import { selectBestAssignment } from "@/lib/assignment-engine";
import type {
  AssignmentDriver,
  AssignmentTransfer,
  AssignmentVehicle,
  PlannedTransfer
} from "@/lib/assignment-engine";

const now = new Date("2026-06-29T12:00:00.000Z");

const hotel = {
  id: "hotel",
  latitude: 39.57,
  longitude: 2.65,
  name: "Hotel"
};

const airport = {
  id: "airport",
  latitude: 39.5517,
  longitude: 2.7388,
  name: "Airport"
};

function driver(overrides: Partial<AssignmentDriver>): AssignmentDriver {
  return {
    activeIncidentId: null,
    assignedVehicleId: "vehicle-1",
    id: "driver-1",
    lastLocation: hotel,
    lastLocationUpdatedAt: now,
    shiftEndsAt: new Date("2026-06-29T22:00:00.000Z"),
    shiftStartedAt: new Date("2026-06-29T08:00:00.000Z"),
    status: "available",
    ...overrides
  };
}

function vehicle(overrides: Partial<AssignmentVehicle>): AssignmentVehicle {
  return {
    capacity: 4,
    id: "vehicle-1",
    status: "assigned",
    ...overrides
  };
}

function planned(overrides: Partial<PlannedTransfer>): PlannedTransfer {
  return {
    assignedDriverId: "driver-1",
    destination: airport,
    estimatedArrivalAt: new Date("2026-06-29T12:10:00.000Z"),
    id: "planned-1",
    origin: hotel,
    requestedPickupAt: new Date("2026-06-29T11:50:00.000Z"),
    status: "in_progress",
    ...overrides
  };
}

const transfer: AssignmentTransfer = {
  destination: airport,
  id: "transfer-1",
  origin: hotel,
  passengerCount: 2,
  priority: "normal",
  requestedPickupAt: new Date("2026-06-29T12:30:00.000Z")
};

describe("assignment engine", () => {
  it("assigns the closest viable driver with traceable routing", async () => {
    const result = await selectBestAssignment({
      drivers: [
        driver({
          assignedVehicleId: "vehicle-far",
          id: "far",
          lastLocation: airport
        }),
        driver({
          assignedVehicleId: "vehicle-near",
          id: "near",
          lastLocation: hotel
        })
      ],
      now,
      transfer,
      vehicles: [
        vehicle({ id: "vehicle-far" }),
        vehicle({ id: "vehicle-near" })
      ]
    });

    expect(result.status).toBe("assigned");
    if (result.status === "assigned") {
      expect(result.bestCandidate.driver.id).toBe("near");
      expect(result.bestCandidate.routeToPickup.provider).toBe("haversine");
      expect(result.bestCandidate.serviceRoute.distanceMeters).toBeGreaterThan(
        0
      );
      expect(result.bestCandidate.explanation).toContain(
        "closest_viable_driver"
      );
    }
  });

  it("moves the transfer to attention when no candidates exist", async () => {
    const result = await selectBestAssignment({
      drivers: [],
      now,
      transfer,
      vehicles: []
    });

    expect(result).toMatchObject({
      failureReason: "no_drivers_available",
      status: "needs_attention"
    });
  });

  it("rejects drivers without enough vehicle capacity", async () => {
    const result = await selectBestAssignment({
      drivers: [driver({})],
      now,
      transfer: { ...transfer, passengerCount: 6 },
      vehicles: [vehicle({ capacity: 4 })]
    });

    expect(result.status).toBe("needs_attention");
    expect(result.rejected[0]?.reason).toBe("vehicle_capacity");
  });

  it("requires a larger vehicle when luggage needs capacity review", async () => {
    const result = await selectBestAssignment({
      drivers: [
        driver({ assignedVehicleId: "standard", id: "standard-driver" }),
        driver({ assignedVehicleId: "van", id: "van-driver" })
      ],
      now,
      transfer: {
        ...transfer,
        fitsStandardVehicle: "no",
        luggageCount: 4,
        requiresCapacityReview: true
      },
      vehicles: [
        vehicle({ capacity: 4, id: "standard" }),
        vehicle({ capacity: 8, id: "van" })
      ]
    });

    expect(result.status).toBe("assigned");
    if (result.status === "assigned") {
      expect(result.bestCandidate.driver.id).toBe("van-driver");
    }
    expect(result.rejected).toContainEqual({
      driverId: "standard-driver",
      reason: "capacity_review_required"
    });
  });

  it("rejects incidents, blocked vehicles and inactive shifts", async () => {
    const result = await selectBestAssignment({
      drivers: [
        driver({ activeIncidentId: "incident", id: "incident-driver" }),
        driver({
          assignedVehicleId: "blocked",
          id: "blocked-driver"
        }),
        driver({ id: "off-shift", shiftStartedAt: null })
      ],
      now,
      transfer,
      vehicles: [
        vehicle({ id: "vehicle-1" }),
        vehicle({ id: "blocked", status: "maintenance" })
      ]
    });

    expect(result.status).toBe("needs_attention");
    expect(result.rejected).toEqual(
      expect.arrayContaining([
        { driverId: "incident-driver", reason: "driver_incident" },
        { driverId: "blocked-driver", reason: "vehicle_unavailable" },
        { driverId: "off-shift", reason: "driver_off_shift" }
      ])
    );
  });

  it("penalizes ageing locations and rejects locations older than ten minutes", async () => {
    const result = await selectBestAssignment({
      drivers: [
        driver({
          assignedVehicleId: "fresh-vehicle",
          id: "fresh",
          lastLocationUpdatedAt: new Date("2026-06-29T11:59:00.000Z")
        }),
        driver({
          assignedVehicleId: "warning-vehicle",
          id: "warning",
          lastLocationUpdatedAt: new Date("2026-06-29T11:56:00.000Z")
        }),
        driver({
          assignedVehicleId: "stale-vehicle",
          id: "stale",
          lastLocationUpdatedAt: new Date("2026-06-29T11:49:00.000Z")
        })
      ],
      now,
      transfer,
      vehicles: [
        vehicle({ id: "fresh-vehicle" }),
        vehicle({ id: "warning-vehicle" }),
        vehicle({ id: "stale-vehicle" })
      ]
    });

    expect(result.status).toBe("assigned");
    if (result.status === "assigned") {
      expect(result.bestCandidate.driver.id).toBe("fresh");
      expect(
        result.candidates.find((item) => item.driver.id === "warning")?.score
          .risk
      ).toBeGreaterThan(result.bestCandidate.score.risk);
    }
    expect(result.rejected).toContainEqual({
      driverId: "stale",
      reason: "driver_location_stale"
    });
  });

  it("chains an active transfer when post-dropoff travel remains viable", async () => {
    const result = await selectBestAssignment({
      drivers: [driver({ status: "transporting" })],
      now,
      plannedTransfers: [planned({})],
      transfer: { ...transfer, destination: hotel, origin: airport },
      vehicles: [vehicle({})]
    });

    expect(result.status).toBe("assigned");
    if (result.status === "assigned") {
      expect(result.bestCandidate.isChained).toBe(true);
      expect(result.bestCandidate.previousTransfer?.id).toBe("planned-1");
      expect(result.bestCandidate.explanation).toContain(
        "current_transfer_considered"
      );
    }
  });

  it("rejects an active transfer that cannot reach the new pickup safely", async () => {
    const result = await selectBestAssignment({
      drivers: [driver({ status: "transporting" })],
      now,
      plannedTransfers: [
        planned({
          estimatedArrivalAt: new Date("2026-06-29T12:25:00.000Z")
        })
      ],
      transfer,
      vehicles: [vehicle({})]
    });

    expect(result.status).toBe("needs_attention");
    expect(result.rejected[0]?.reason).toBe("arrival_too_late");
  });

  it("keeps a compatible future transfer in the driver agenda", async () => {
    const next = planned({
      id: "next",
      origin: airport,
      requestedPickupAt: new Date("2026-06-29T13:20:00.000Z"),
      estimatedArrivalAt: new Date("2026-06-29T13:45:00.000Z"),
      status: "assigned"
    });
    const result = await selectBestAssignment({
      drivers: [driver({})],
      now,
      plannedTransfers: [next],
      transfer,
      vehicles: [vehicle({})]
    });

    expect(result.status).toBe("assigned");
    if (result.status === "assigned") {
      expect(result.bestCandidate.nextTransfer?.id).toBe("next");
      expect(result.bestCandidate.marginBeforeNextMinutes).toBeGreaterThan(0);
    }
  });

  it("rejects a new transfer that would compromise the next service", async () => {
    const result = await selectBestAssignment({
      drivers: [driver({})],
      now,
      plannedTransfers: [
        planned({
          id: "next",
          origin: airport,
          requestedPickupAt: new Date("2026-06-29T13:00:00.000Z"),
          estimatedArrivalAt: new Date("2026-06-29T13:25:00.000Z"),
          status: "assigned"
        })
      ],
      transfer,
      vehicles: [vehicle({})]
    });

    expect(result.status).toBe("needs_attention");
    expect(result.rejected[0]?.reason).toBe("schedule_conflict");
  });

  it("applies the ten-minute airport pickup buffer", async () => {
    const constrainedTransfer = {
      ...transfer,
      requestedPickupAt: new Date("2026-06-29T12:25:00.000Z")
    };
    const standard = await selectBestAssignment({
      drivers: [driver({ lastLocation: airport })],
      now,
      transfer: constrainedTransfer,
      vehicles: [vehicle({})]
    });
    const airportPickup = await selectBestAssignment({
      drivers: [driver({ lastLocation: airport })],
      now,
      transfer: { ...constrainedTransfer, isFlightRelated: true },
      vehicles: [vehicle({})]
    });

    expect(standard.status).toBe("assigned");
    expect(airportPickup.status).toBe("needs_attention");
    expect(airportPickup.rejected[0]?.reason).toBe("arrival_too_late");
  });
});
