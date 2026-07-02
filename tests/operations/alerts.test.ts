import { describe, expect, it } from "vitest";

import {
  buildOperationalAlerts,
  type AlertDriver,
  type AlertTransfer,
  type AlertVehicle
} from "@/features/operations/alerts";

const now = new Date("2026-06-29T12:00:00.000Z");

function transfer(overrides: Partial<AlertTransfer>): AlertTransfer {
  return {
    assignedDriverId: null,
    estimatedPickupAt: null,
    id: "transfer-1",
    passengerReference: "Guest 1",
    priority: "normal",
    reassignmentReason: null,
    requestedPickupAt: "2026-06-29T12:30:00.000Z",
    status: "requested",
    ...overrides
  };
}

function driver(overrides: Partial<AlertDriver>): AlertDriver {
  return {
    activeIncidentId: null,
    assignedVehicleId: "vehicle-1",
    id: "driver-1",
    lastLocationUpdatedAt: "2026-06-29T11:55:00.000Z",
    status: "available",
    ...overrides
  };
}

function vehicle(overrides: Partial<AlertVehicle>): AlertVehicle {
  return {
    id: "vehicle-1",
    plate: "0000ZZZ",
    status: "assigned",
    ...overrides
  };
}

describe("operational alerts", () => {
  it("raises critical alerts for transfers that need attention", () => {
    const alerts = buildOperationalAlerts({
      drivers: [driver({})],
      incidents: [],
      now,
      transfers: [
        transfer({
          reassignmentReason: "No driver is available at 18:00.",
          status: "needs_attention"
        })
      ],
      vehicles: [vehicle({})]
    });

    expect(alerts.some((alert) => alert.severity === "critical")).toBe(true);
    expect(alerts[0]?.title).toContain("necesita intervención");
  });

  it("warns when an active driver has no recent location", () => {
    const alerts = buildOperationalAlerts({
      drivers: [
        driver({
          lastLocationUpdatedAt: "2026-06-29T11:20:00.000Z"
        })
      ],
      incidents: [],
      now,
      transfers: [],
      vehicles: [vehicle({})]
    });

    expect(alerts).toContainEqual(
      expect.objectContaining({
        category: "driver",
        title: "Driver sin ubicación reciente"
      })
    );
  });

  it("raises resource demand when pending transfers exceed eligible drivers", () => {
    const alerts = buildOperationalAlerts({
      drivers: [
        driver({
          assignedVehicleId: null
        })
      ],
      incidents: [],
      now,
      transfers: [
        transfer({ id: "transfer-1" }),
        transfer({ id: "transfer-2", passengerReference: "Guest 2" })
      ],
      vehicles: [vehicle({})]
    });

    expect(alerts).toContainEqual(
      expect.objectContaining({
        category: "resource",
        severity: "critical"
      })
    );
  });
});
