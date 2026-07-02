import { describe, expect, it } from "vitest";

import {
  buildOperationsMetrics,
  type MetricsLocation,
  type MetricsTransfer
} from "@/features/operations/metrics";

const locations: MetricsLocation[] = [
  {
    id: "hotel",
    latitude: 39.57,
    longitude: 2.65
  },
  {
    id: "airport",
    latitude: 39.5517,
    longitude: 2.7388
  }
];

function transfer(overrides: Partial<MetricsTransfer>): MetricsTransfer {
  return {
    assignedDriverId: "driver-1",
    assignedVehicleId: "vehicle-1",
    assignmentType: "automatic",
    createdAt: "2026-06-29T12:00:00.000Z",
    destinationLocationId: "airport",
    estimatedPickupAt: "2026-06-29T12:05:00.000Z",
    id: "transfer-1",
    originLocationId: "hotel",
    priority: "normal",
    requestedPickupAt: "2026-06-29T12:00:00.000Z",
    status: "completed",
    ...overrides
  };
}

describe("operations metrics", () => {
  it("calculates automation and intervention rates", () => {
    const metrics = buildOperationsMetrics({
      drivers: [{ id: "driver-1", label: "Driver 1" }],
      events: [
        {
          createdAt: "2026-06-29T12:02:00.000Z",
          eventType: "assignment_failed",
          transferId: "manual"
        }
      ],
      locations,
      transfers: [
        transfer({ id: "automatic", assignmentType: "automatic" }),
        transfer({
          assignmentType: "manual",
          id: "manual",
          status: "needs_attention"
        })
      ],
      vehicles: [{ id: "vehicle-1", label: "Vehicle 1" }]
    });

    expect(metrics.totalTransfers).toBe(2);
    expect(metrics.assignedAutomatically).toBe(1);
    expect(metrics.automationRate).toBe(0.5);
    expect(metrics.transfersRequiringIntervention).toBe(1);
    expect(metrics.coordinatorInterventionRate).toBe(0.5);
  });

  it("calculates average assignment time from transfer events", () => {
    const metrics = buildOperationsMetrics({
      drivers: [],
      events: [
        {
          createdAt: "2026-06-29T12:00:00.000Z",
          eventType: "transfer_created",
          transferId: "transfer-1"
        },
        {
          createdAt: "2026-06-29T12:04:00.000Z",
          eventType: "driver_assigned",
          transferId: "transfer-1"
        }
      ],
      locations,
      transfers: [transfer({ id: "transfer-1" })],
      vehicles: []
    });

    expect(metrics.averageAssignmentMinutes).toBe(4);
  });

  it("estimates empty mileage reduction for chained transfers", () => {
    const metrics = buildOperationsMetrics({
      drivers: [],
      events: [],
      locations,
      transfers: [
        transfer({ assignmentType: "automatic", id: "transfer-1" }),
        transfer({ assignmentType: "chained", id: "transfer-2" })
      ],
      vehicles: []
    });

    expect(metrics.chainedTransfers).toBe(1);
    expect(metrics.emptyMileageReductionKm).toBeGreaterThan(0);
    expect(metrics.estimatedActualEmptyKm).toBeLessThan(
      metrics.estimatedBaselineEmptyKm
    );
  });
});
