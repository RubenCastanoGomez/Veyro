import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import {
  buildLiveMapModel,
  filterLiveMapDrivers,
  type LiveMapDriverInput,
  type LiveMapLocationInput,
  type LiveMapTransferInput,
  type LiveMapVehicleInput
} from "@/features/operations/live-map";
import {
  getMapProviderStatus,
  getTileLayers,
  liveMapTypeOptions
} from "@/features/operations/map-provider";

const now = new Date("2026-06-29T12:00:00.000Z");
const root = process.cwd();

function readProjectFile(path: string) {
  return readFileSync(join(root, path), "utf8");
}

const locations: LiveMapLocationInput[] = [
  {
    id: "hotel",
    latitude: 39.57,
    longitude: 2.65,
    name: "Hotel",
    type: "hotel"
  },
  {
    id: "airport",
    latitude: 39.5517,
    longitude: 2.7388,
    name: "Airport",
    type: "airport"
  }
];

const vehicles: LiveMapVehicleInput[] = [
  {
    id: "vehicle-1",
    label: "0000ZZZ · Cupra Terramar",
    status: "available"
  }
];

function driver(overrides: Partial<LiveMapDriverInput>): LiveMapDriverInput {
  return {
    assignedVehicleId: "vehicle-1",
    hasActiveShift: true,
    id: "driver-1",
    lastKnownLatitude: 39.57,
    lastKnownLongitude: 2.65,
    lastLocationUpdatedAt: "2026-06-29T11:59:30.000Z",
    status: "available",
    userId: "22222222-2222-4222-8222-222222222222",
    ...overrides
  };
}

function transfer(
  overrides: Partial<LiveMapTransferInput>
): LiveMapTransferInput {
  return {
    assignedDriverId: "driver-1",
    assignedVehicleId: "vehicle-1",
    destinationLocationId: "airport",
    estimatedArrivalAt: "2026-06-29T12:45:00.000Z",
    estimatedPickupAt: "2026-06-29T12:15:00.000Z",
    id: "transfer-1",
    originLocationId: "hotel",
    passengerReference: "Guest 1",
    priority: "normal",
    requestedPickupAt: "2026-06-29T12:10:00.000Z",
    status: "confirmed",
    ...overrides
  };
}

describe("live map model", () => {
  it("exposes supported map type layers", () => {
    expect(liveMapTypeOptions.map((option) => option.value)).toEqual([
      "standard",
      "satellite",
      "hybrid",
      "terrain"
    ]);
    expect(getTileLayers("standard")[0]?.urlTemplate).toBe(
      "/api/map-tiles/standard/{z}/{x}/{y}"
    );
    expect(getTileLayers("hybrid")).toHaveLength(2);
    expect(
      getTileLayers("standard").some((layer) =>
        layer.urlTemplate.includes("tile.openstreetmap.org")
      )
    ).toBe(false);
  });

  it("reports missing provider configuration", () => {
    expect(getMapProviderStatus("disabled")).toEqual(
      expect.objectContaining({
        status: "missing_provider"
      })
    );
  });

  it("builds markers for locations and drivers with fresh location", () => {
    const model = buildLiveMapModel({
      drivers: [driver({})],
      locations,
      now,
      transfers: [],
      vehicles
    });

    expect(model.locationMarkers).toHaveLength(2);
    expect(model.driverMarkers).toHaveLength(1);
    expect(model.driversWithoutLocation).toBe(0);
    expect(model.drivers[0]?.tone).toBe("ok");
    expect(model.drivers[0]?.locationFreshness).toBe("fresh");
  });

  it("tracks drivers without location", () => {
    const model = buildLiveMapModel({
      drivers: [
        driver({
          lastKnownLatitude: null,
          lastKnownLongitude: null,
          lastLocationUpdatedAt: null
        })
      ],
      locations,
      now,
      transfers: [],
      vehicles
    });

    expect(model.driverMarkers).toHaveLength(0);
    expect(model.driversWithoutLocation).toBe(1);
    expect(model.drivers[0]?.tone).toBe("danger");
    expect(model.drivers[0]?.locationFreshness).toBe("offline");
  });

  it("uses the shared fresh, stale and offline thresholds", () => {
    const model = buildLiveMapModel({
      drivers: [
        driver({
          id: "stale-driver",
          lastLocationUpdatedAt: "2026-06-29T11:58:00.000Z"
        }),
        driver({
          id: "offline-driver",
          lastLocationUpdatedAt: "2026-06-29T11:54:59.000Z",
          userId: "33333333-3333-4333-8333-333333333333"
        })
      ],
      locations,
      now,
      transfers: [],
      vehicles
    });

    expect(model.staleDrivers).toBe(2);
    expect(model.drivers.map((item) => item.locationFreshness)).toEqual([
      "stale",
      "offline"
    ]);
    expect(model.drivers.every((item) => item.tone === "danger")).toBe(true);
  });

  it("excludes off-shift drivers while preserving their stored location", () => {
    const model = buildLiveMapModel({
      drivers: [driver({ hasActiveShift: false, status: "off_shift" })],
      locations,
      now,
      transfers: [],
      vehicles
    });

    expect(model.drivers).toHaveLength(0);
    expect(model.driverMarkers).toHaveLength(0);
    expect(driver({ hasActiveShift: false }).lastKnownLatitude).toBe(39.57);
  });

  it("supports an empty driver state", () => {
    const model = buildLiveMapModel({
      drivers: [],
      locations,
      now,
      transfers: [],
      vehicles
    });

    expect(model.drivers).toHaveLength(0);
    expect(model.driverMarkers).toHaveLength(0);
    expect(model.locationMarkers).toHaveLength(2);
  });

  it("lists active transfers with route labels", () => {
    const model = buildLiveMapModel({
      drivers: [driver({})],
      locations,
      now,
      transfers: [transfer({})],
      vehicles
    });

    expect(model.activeTransfers).toHaveLength(1);
    expect(model.activeTransfers[0]).toEqual(
      expect.objectContaining({
        destinationName: "Airport",
        distanceLabel: expect.stringContaining("km"),
        originName: "Hotel",
        passengerReference: "Guest 1",
        vehicleLabel: "0000ZZZ · Cupra Terramar"
      })
    );
  });

  it("selects the transfer currently in progress for a driver", () => {
    const model = buildLiveMapModel({
      drivers: [driver({})],
      locations,
      now,
      transfers: [
        transfer({
          id: "future-transfer",
          requestedPickupAt: "2026-06-29T14:00:00.000Z",
          status: "assigned"
        }),
        transfer({
          id: "current-transfer",
          requestedPickupAt: "2026-06-29T11:30:00.000Z",
          status: "in_progress"
        })
      ],
      vehicles
    });

    expect(model.drivers[0]?.activeTransferId).toBe("current-transfer");
    expect(model.drivers[0]?.nextDestinationName).toBe("Airport");
  });

  it("filters drivers by status and search query", () => {
    const model = buildLiveMapModel({
      drivers: [
        driver({ id: "driver-1", status: "available" }),
        driver({
          id: "driver-2",
          status: "standby",
          userId: "33333333-3333-4333-8333-333333333333"
        })
      ],
      locations,
      now,
      transfers: [],
      vehicles
    });

    expect(
      filterLiveMapDrivers(model.drivers, {
        query: "standby",
        statuses: new Set(["available", "standby"]),
        transferStatuses: new Set(["none"]),
        vehicleStatuses: new Set(["available"])
      })
    ).toHaveLength(1);
    expect(
      filterLiveMapDrivers(model.drivers, {
        statuses: new Set(["available"])
      })
    ).toHaveLength(1);
  });

  it("excludes drivers with a blocking incident from active markers", () => {
    const model = buildLiveMapModel({
      drivers: [driver({ hasActiveShift: true, status: "incident" })],
      locations,
      now,
      transfers: [],
      vehicles
    });

    expect(model.drivers).toHaveLength(0);
    expect(model.driverMarkers).toHaveLength(0);
  });

  it("filters drivers by vehicle and transfer status", () => {
    const model = buildLiveMapModel({
      drivers: [
        driver({ assignedVehicleId: "vehicle-1", id: "driver-1" }),
        driver({
          assignedVehicleId: null,
          id: "driver-2",
          status: "standby",
          userId: "44444444-4444-4444-8444-444444444444"
        })
      ],
      locations,
      now,
      transfers: [transfer({ status: "confirmed" })],
      vehicles
    });

    expect(
      filterLiveMapDrivers(model.drivers, {
        transferStatuses: new Set(["confirmed"]),
        vehicleStatuses: new Set(["available"])
      }).map((item) => item.id)
    ).toEqual(["driver-1"]);

    expect(
      filterLiveMapDrivers(model.drivers, {
        transferStatuses: new Set(["none"]),
        vehicleStatuses: new Set(["unassigned"])
      }).map((item) => item.id)
    ).toEqual(["driver-2"]);
  });

  it("keeps map controls inside the map and prevents accidental drag selection", () => {
    const component = readProjectFile(
      "src/features/operations/components/live-map-view.tsx"
    );

    expect(component).toContain("pointer-events-none absolute inset-x-3 top-3");
    expect(component).toContain('data-testid="map-type-controls"');
    expect(component).toContain('data-testid="map-action-controls"');
    expect(component).toContain("min-w-0 overflow-x-auto");
    expect(component).toContain(
      "flex min-w-0 flex-1 items-center gap-2 overflow-x-auto"
    );
    expect(component).not.toContain("SearchField");
    expect(component).not.toContain("map.searchDriver");
    expect(component).toContain("select-none");
    expect(component).toContain("event.preventDefault()");
    expect(component).toContain("bg-panel/92");
    expect(component).toContain("absolute inset-0 z-[35]");
    expect(component).toContain(
      "pointer-events-none absolute bottom-3 left-3 right-3 top-[132px]"
    );
    expect(component).toContain("md:bottom-4 md:left-4 md:right-4");
    expect(component).toContain("md:items-start md:justify-start");
    expect(component).not.toContain("md:items-start md:justify-end");
    expect(component).toContain("w-full max-w-[390px]");
    expect(component).toContain("overflow-hidden");
    expect(component).toContain("min-h-0 gap-3 overflow-y-auto");
    expect(component).toContain(
      "setZoom((current) => Math.min(18, current + 1))"
    );
    expect(component).toContain(
      "setZoom((current) => Math.max(3, current - 1))"
    );
    expect(component).toContain("MAP_INTERACTION_SURFACE_CLASS");
    expect(component).toContain("installMapGestureCapture");
    expect(component).toContain("getWheelZoomStep");
    expect(component).toContain('data-map-gesture-pass-through="true"');
    expect(component).toContain("getPinchZoomLevel");
    expect(component).toContain("map.realtimeActive");
    expect(component).toContain("/api/routing/driver-route");
    expect(component).toContain("new AbortController()");
    expect(component).toContain("liveRouteCacheRef");
    expect(component).toContain("<polyline");
    expect(component).not.toContain("<line\n");
    expect(component).toContain("selectedDriverId === driverId");
  });
});
