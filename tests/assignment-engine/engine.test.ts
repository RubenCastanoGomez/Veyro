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

const transfer: AssignmentTransfer = {
  destination: airport,
  id: "transfer-1",
  origin: hotel,
  passengerCount: 2,
  priority: "normal",
  requestedPickupAt: new Date("2026-06-29T12:20:00.000Z")
};

describe("assignment engine", () => {
  it("assigns the lowest cost compatible driver", () => {
    const result = selectBestAssignment({
      drivers: [
        driver({ id: "far", lastLocation: airport }),
        driver({ id: "near", lastLocation: hotel })
      ],
      now,
      transfer,
      vehicles: [vehicle({ id: "vehicle-1" }), vehicle({ id: "vehicle-2" })]
    });

    expect(result.status).toBe("assigned");
    expect(
      result.status === "assigned" ? result.bestCandidate.driver.id : null
    ).toBe("near");
  });

  it("rejects drivers without enough vehicle capacity", () => {
    const result = selectBestAssignment({
      drivers: [driver({})],
      now,
      transfer: { ...transfer, passengerCount: 6 },
      vehicles: [vehicle({ capacity: 4 })]
    });

    expect(result.status).toBe("needs_attention");
    expect(result.rejected[0]?.reason).toBe("vehicle_capacity");
  });

  it("requires a larger vehicle when luggage or fit review is needed", () => {
    const result = selectBestAssignment({
      drivers: [
        driver({ assignedVehicleId: "standard", id: "standard-driver" }),
        driver({ assignedVehicleId: "premium-van", id: "van-driver" })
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
        vehicle({ capacity: 8, id: "premium-van" })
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

  it("rejects drivers with blocked vehicles", () => {
    const result = selectBestAssignment({
      drivers: [driver({})],
      now,
      transfer,
      vehicles: [vehicle({ status: "maintenance" })]
    });

    expect(result.status).toBe("needs_attention");
    expect(result.rejected[0]?.reason).toBe("vehicle_unavailable");
  });

  it("rejects non-operational drivers", () => {
    const result = selectBestAssignment({
      drivers: [driver({ status: "transporting" })],
      now,
      transfer,
      vehicles: [vehicle({})]
    });

    expect(result.status).toBe("needs_attention");
    expect(result.rejected[0]?.reason).toBe("driver_unavailable");
  });

  it("adds extra safety margin for flight-related scheduled transfers", () => {
    const result = selectBestAssignment({
      drivers: [driver({ lastLocation: airport })],
      now,
      plannedTransfers: [],
      transfer: {
        ...transfer,
        isFlightRelated: true,
        requestedPickupAt: new Date("2026-06-29T12:30:00.000Z")
      },
      vehicles: [vehicle({})]
    });

    expect(result.status).toBe("needs_attention");
    expect(result.rejected[0]?.reason).toBe("arrival_too_late");
  });

  it("prioritizes chained services when timing is compatible", () => {
    const previousTransfer: PlannedTransfer = {
      assignedDriverId: "chain-driver",
      destination: airport,
      estimatedArrivalAt: new Date("2026-06-29T13:00:00.000Z"),
      id: "previous",
      origin: hotel,
      status: "completed"
    };
    const scheduledTransfer: AssignmentTransfer = {
      ...transfer,
      id: "return",
      origin: airport,
      destination: hotel,
      requestedPickupAt: new Date("2026-06-29T13:25:00.000Z")
    };
    const result = selectBestAssignment({
      drivers: [
        driver({
          assignedVehicleId: "vehicle-chain",
          id: "chain-driver",
          lastLocation: hotel
        }),
        driver({
          assignedVehicleId: "vehicle-other",
          id: "other-driver",
          lastLocation: hotel
        })
      ],
      now,
      plannedTransfers: [previousTransfer],
      transfer: scheduledTransfer,
      vehicles: [
        vehicle({ id: "vehicle-chain" }),
        vehicle({ id: "vehicle-other" })
      ]
    });

    expect(result.status).toBe("assigned");
    if (result.status === "assigned") {
      expect(result.bestCandidate.driver.id).toBe("chain-driver");
      expect(result.bestCandidate.isChained).toBe(true);
    }
  });

  it("rejects incompatible overlapping planned services", () => {
    const plannedTransfer: PlannedTransfer = {
      assignedDriverId: "driver-1",
      destination: airport,
      estimatedArrivalAt: new Date("2026-06-29T12:28:00.000Z"),
      id: "overlap",
      origin: hotel,
      status: "confirmed"
    };

    const result = selectBestAssignment({
      drivers: [driver({})],
      now,
      plannedTransfers: [plannedTransfer],
      transfer: {
        ...transfer,
        requestedPickupAt: new Date("2026-06-29T12:35:00.000Z")
      },
      vehicles: [vehicle({})]
    });

    expect(result.status).toBe("needs_attention");
    expect(result.rejected[0]?.reason).toBe("schedule_conflict");
  });
});
