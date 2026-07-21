import type {
  DriverStatus,
  LocationType,
  TransferPriority,
  TransferStatus,
  VehicleStatus
} from "@/types/domain";
import {
  estimateTravelMinutes,
  haversineDistanceKm
} from "@/lib/assignment-engine/distance";

import {
  getLiveRouteTarget,
  liveRouteTransferStatuses,
  selectCurrentLiveRouteTransfer
} from "./live-route-shared";

export type MapTone = "danger" | "info" | "neutral" | "ok" | "warning";

export type LiveMapDriverInput = {
  assignedVehicleId: string | null;
  hasActiveShift: boolean;
  id: string;
  lastKnownLatitude: number | null;
  lastKnownLongitude: number | null;
  lastLocationUpdatedAt: string | null;
  status: DriverStatus;
  userId: string;
};

export type LiveMapLocationInput = {
  id: string;
  latitude: number;
  longitude: number;
  name: string;
  type: LocationType;
};

export type LiveMapVehicleInput = {
  id: string;
  label: string;
  plate?: string;
  status: VehicleStatus;
};

export type LiveMapTransferInput = {
  assignedDriverId: string | null;
  assignedVehicleId: string | null;
  destinationLocationId: string;
  estimatedArrivalAt: string | null;
  estimatedPickupAt: string | null;
  id: string;
  originLocationId: string;
  passengerReference: string;
  priority: TransferPriority;
  requestedPickupAt: string;
  status: TransferStatus;
};

export type LiveMapMarker = {
  id: string;
  kind: "driver" | "location";
  label: string;
  latitude: number;
  longitude: number;
  status?: DriverStatus | LocationType;
  tone: MapTone;
  x: number;
  y: number;
};

export type LiveMapTransfer = {
  assignedDriverId: string | null;
  destinationName: string;
  destinationPoint: { latitude: number; longitude: number } | null;
  distanceLabel: string;
  driverLabel: string;
  etaLabel: string;
  id: string;
  originName: string;
  originPoint: { latitude: number; longitude: number } | null;
  passengerReference: string;
  priority: TransferPriority;
  requestedPickupAt: string;
  status: TransferStatus;
  vehicleLabel: string;
};

export type LiveMapDriver = {
  id: string;
  activeTransferId: string | null;
  etaLabel: string;
  lastKnownLatitude: number | null;
  lastKnownLongitude: number | null;
  lastLocationLabel: string;
  nextDestinationName: string;
  status: DriverStatus;
  tone: MapTone;
  transferStatus: TransferStatus | "none";
  userLabel: string;
  vehicleLabel: string;
  vehiclePlate: string;
  vehicleStatus: VehicleStatus | "unassigned";
};

export type LiveMapModel = {
  activeTransfers: LiveMapTransfer[];
  drivers: LiveMapDriver[];
  driverMarkers: LiveMapMarker[];
  driversWithoutLocation: number;
  locationMarkers: LiveMapMarker[];
  staleDrivers: number;
};

export type LiveMapDriverFilterInput = {
  query?: string;
  statuses?: Set<DriverStatus>;
  transferStatuses?: Set<TransferStatus | "none">;
  vehicleStatuses?: Set<VehicleStatus | "unassigned">;
};

export type BuildLiveMapModelInput = {
  drivers: LiveMapDriverInput[];
  locations: LiveMapLocationInput[];
  now?: Date;
  staleLocationMinutes?: number;
  transfers: LiveMapTransferInput[];
  vehicles: LiveMapVehicleInput[];
};

export function filterLiveMapDrivers(
  drivers: LiveMapDriver[],
  {
    query = "",
    statuses,
    transferStatuses,
    vehicleStatuses
  }: LiveMapDriverFilterInput
) {
  const normalizedQuery = query.trim().toLowerCase();

  return drivers.filter((driver) => {
    if (statuses && !statuses.has(driver.status)) {
      return false;
    }

    if (vehicleStatuses && !vehicleStatuses.has(driver.vehicleStatus)) {
      return false;
    }

    if (transferStatuses && !transferStatuses.has(driver.transferStatus)) {
      return false;
    }

    if (!normalizedQuery) {
      return true;
    }

    return (
      driver.userLabel.toLowerCase().includes(normalizedQuery) ||
      driver.vehicleLabel.toLowerCase().includes(normalizedQuery) ||
      driver.vehiclePlate.toLowerCase().includes(normalizedQuery) ||
      driver.status.toLowerCase().includes(normalizedQuery)
    );
  });
}

const activeTransferStatuses: TransferStatus[] = [
  "requested",
  "assigning",
  "assigned",
  "confirmed",
  "driver_en_route",
  "driver_arrived",
  "passenger_on_board",
  "in_progress",
  "needs_attention"
];

function shortId(value: string) {
  return `${value.slice(0, 8)}...`;
}

function isStale(
  lastLocationUpdatedAt: string | null,
  now: Date,
  staleLocationMinutes: number
) {
  if (!lastLocationUpdatedAt) {
    return true;
  }

  return (
    (now.getTime() - new Date(lastLocationUpdatedAt).getTime()) / 60000 >
    staleLocationMinutes
  );
}

function driverTone(status: DriverStatus, stale: boolean): MapTone {
  if (status === "incident" || stale) {
    return "danger";
  }

  if (status === "available") {
    return "ok";
  }

  if (status === "standby") {
    return "info";
  }

  if (
    ["reserved", "en_route_to_pickup", "waiting", "transporting"].includes(
      status
    )
  ) {
    return "warning";
  }

  return "neutral";
}

function formatLastLocation(value: string | null, now: Date) {
  if (!value) {
    return "--";
  }

  const ageMinutes = Math.max(
    0,
    Math.round((now.getTime() - new Date(value).getTime()) / 60000)
  );

  return ageMinutes <= 1 ? "1 min" : `${ageMinutes} min`;
}

function formatEta(value: string | null) {
  if (!value) {
    return "--";
  }

  return new Intl.DateTimeFormat(undefined, {
    timeStyle: "short"
  }).format(new Date(value));
}

function formatDistance(kilometers: number | null) {
  if (kilometers === null) {
    return "--";
  }

  return `${kilometers.toFixed(kilometers >= 10 ? 0 : 1)} km`;
}

function normalizeMarkers(
  markers: Omit<LiveMapMarker, "x" | "y">[]
): LiveMapMarker[] {
  if (markers.length === 0) {
    return [];
  }

  const latitudes = markers.map((marker) => marker.latitude);
  const longitudes = markers.map((marker) => marker.longitude);
  let minLatitude = Math.min(...latitudes);
  let maxLatitude = Math.max(...latitudes);
  let minLongitude = Math.min(...longitudes);
  let maxLongitude = Math.max(...longitudes);

  if (minLatitude === maxLatitude) {
    minLatitude -= 0.01;
    maxLatitude += 0.01;
  }

  if (minLongitude === maxLongitude) {
    minLongitude -= 0.01;
    maxLongitude += 0.01;
  }

  return markers.map((marker) => {
    const x =
      ((marker.longitude - minLongitude) / (maxLongitude - minLongitude)) * 86 +
      7;
    const y =
      (1 - (marker.latitude - minLatitude) / (maxLatitude - minLatitude)) * 86 +
      7;

    return {
      ...marker,
      x: Math.min(95, Math.max(5, x)),
      y: Math.min(95, Math.max(5, y))
    };
  });
}

export function buildLiveMapModel({
  drivers,
  locations,
  now = new Date(),
  staleLocationMinutes = 20,
  transfers,
  vehicles
}: BuildLiveMapModelInput): LiveMapModel {
  const activeDrivers = drivers.filter(
    (driver) =>
      driver.hasActiveShift &&
      !["off_shift", "offline", "break", "incident"].includes(driver.status)
  );
  const vehicleById = new Map(vehicles.map((vehicle) => [vehicle.id, vehicle]));
  const locationById = new Map(
    locations.map((location) => [location.id, location])
  );
  const driversWithoutLocation = activeDrivers.filter(
    (driver) =>
      driver.lastKnownLatitude === null || driver.lastKnownLongitude === null
  ).length;
  const staleDrivers = activeDrivers.filter((driver) =>
    isStale(driver.lastLocationUpdatedAt, now, staleLocationMinutes)
  ).length;

  const rawLocationMarkers: Omit<LiveMapMarker, "x" | "y">[] = locations.map(
    (location) => ({
      id: `location-${location.id}`,
      kind: "location",
      label: location.name,
      latitude: location.latitude,
      longitude: location.longitude,
      status: location.type,
      tone: "neutral"
    })
  );
  const rawDriverMarkers: Omit<LiveMapMarker, "x" | "y">[] = activeDrivers
    .filter(
      (driver) =>
        driver.lastKnownLatitude !== null && driver.lastKnownLongitude !== null
    )
    .map((driver) => {
      const stale = isStale(
        driver.lastLocationUpdatedAt,
        now,
        staleLocationMinutes
      );

      return {
        id: `driver-${driver.id}`,
        kind: "driver",
        label: shortId(driver.userId),
        latitude: driver.lastKnownLatitude ?? 0,
        longitude: driver.lastKnownLongitude ?? 0,
        status: driver.status,
        tone: driverTone(driver.status, stale)
      };
    });
  const normalizedMarkers = normalizeMarkers([
    ...rawLocationMarkers,
    ...rawDriverMarkers
  ]);
  const locationMarkerIds = new Set(
    rawLocationMarkers.map((marker) => marker.id)
  );
  const activeTransfers = transfers
    .filter((transfer) => activeTransferStatuses.includes(transfer.status))
    .map((transfer) => {
      const origin = locationById.get(transfer.originLocationId);
      const destination = locationById.get(transfer.destinationLocationId);
      const vehicle = transfer.assignedVehicleId
        ? vehicleById.get(transfer.assignedVehicleId)
        : null;
      const distanceKm =
        origin && destination
          ? haversineDistanceKm(
              {
                latitude: origin.latitude,
                longitude: origin.longitude
              },
              {
                latitude: destination.latitude,
                longitude: destination.longitude
              }
            )
          : null;

      return {
        assignedDriverId: transfer.assignedDriverId,
        destinationName: destination?.name ?? "--",
        destinationPoint: destination
          ? {
              latitude: destination.latitude,
              longitude: destination.longitude
            }
          : null,
        distanceLabel: formatDistance(distanceKm),
        driverLabel: transfer.assignedDriverId
          ? shortId(transfer.assignedDriverId)
          : "--",
        etaLabel: formatEta(
          transfer.estimatedArrivalAt ?? transfer.estimatedPickupAt
        ),
        id: transfer.id,
        originName: origin?.name ?? "--",
        originPoint: origin
          ? {
              latitude: origin.latitude,
              longitude: origin.longitude
            }
          : null,
        passengerReference: transfer.passengerReference,
        priority: transfer.priority,
        requestedPickupAt: transfer.requestedPickupAt,
        status: transfer.status,
        vehicleLabel: vehicle?.label ?? "--"
      };
    });
  const activeTransfersByDriverId = activeTransfers.reduce<
    Map<string, LiveMapTransfer[]>
  >((byDriver, transfer) => {
    if (
      !transfer.assignedDriverId ||
      !liveRouteTransferStatuses.includes(transfer.status)
    ) {
      return byDriver;
    }

    const driverTransfers = byDriver.get(transfer.assignedDriverId) ?? [];
    driverTransfers.push(transfer);
    byDriver.set(transfer.assignedDriverId, driverTransfers);
    return byDriver;
  }, new Map());
  const activeTransferByDriverId = new Map(
    Array.from(activeTransfersByDriverId, ([driverId, driverTransfers]) => [
      driverId,
      selectCurrentLiveRouteTransfer(driverTransfers)
    ])
  );

  return {
    activeTransfers,
    driverMarkers: normalizedMarkers.filter(
      (marker) => !locationMarkerIds.has(marker.id)
    ),
    drivers: activeDrivers.map((driver) => {
      const stale = isStale(
        driver.lastLocationUpdatedAt,
        now,
        staleLocationMinutes
      );
      const vehicle = driver.assignedVehicleId
        ? vehicleById.get(driver.assignedVehicleId)
        : null;
      const activeTransfer = activeTransferByDriverId.get(driver.id) ?? null;
      const driverPoint =
        driver.lastKnownLatitude !== null && driver.lastKnownLongitude !== null
          ? {
              latitude: driver.lastKnownLatitude,
              longitude: driver.lastKnownLongitude
            }
          : null;
      const nextTarget = activeTransfer
        ? getLiveRouteTarget(
            activeTransfer.status,
            activeTransfer.originPoint,
            activeTransfer.destinationPoint
          )
        : null;
      const nextDestinationName = activeTransfer
        ? getLiveRouteTarget(
            activeTransfer.status,
            activeTransfer.originName,
            activeTransfer.destinationName
          )
        : null;
      const etaMinutes =
        driverPoint && nextTarget
          ? estimateTravelMinutes(driverPoint, nextTarget, 38)
          : null;

      return {
        activeTransferId: activeTransfer?.id ?? null,
        etaLabel: etaMinutes
          ? `${etaMinutes} min`
          : (activeTransfer?.etaLabel ?? "--"),
        id: driver.id,
        lastKnownLatitude: driver.lastKnownLatitude,
        lastKnownLongitude: driver.lastKnownLongitude,
        lastLocationLabel: formatLastLocation(
          driver.lastLocationUpdatedAt,
          now
        ),
        nextDestinationName: nextDestinationName ?? "--",
        status: driver.status,
        tone: driverTone(driver.status, stale),
        transferStatus: activeTransfer?.status ?? "none",
        userLabel: shortId(driver.userId),
        vehicleLabel: vehicle?.label ?? "--",
        vehiclePlate: vehicle?.plate ?? vehicle?.label.split(" · ")[0] ?? "--",
        vehicleStatus: vehicle?.status ?? "unassigned"
      };
    }),
    driversWithoutLocation,
    locationMarkers: normalizedMarkers.filter((marker) =>
      locationMarkerIds.has(marker.id)
    ),
    staleDrivers
  };
}
