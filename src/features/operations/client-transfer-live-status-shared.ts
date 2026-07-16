import { haversineDistanceKm } from "@/lib/assignment-engine/distance";
import type {
  GeoPoint,
  RoutingProvider,
  TravelEstimate
} from "@/lib/assignment-engine";
import type {
  DriverStatus,
  TransferStatus,
  VehicleStatus
} from "@/types/domain";

export type NearbyDriverCandidate = {
  activeIncidentId: string | null;
  activeMembership: boolean;
  driverId: string;
  eventId: string;
  location: (GeoPoint & { recordedAt: Date }) | null;
  shiftEndsAt: Date | null;
  shiftStartedAt: Date | null;
  status: DriverStatus;
  vehicle: {
    capacity: number;
    currentDriverId: string | null;
    eventId: string;
    status: VehicleStatus;
  } | null;
};

export type DriverEtaState =
  | "available"
  | "driver_location_unavailable"
  | "driver_not_assigned"
  | "driver_ready"
  | "not_applicable"
  | "pickup_location_unavailable"
  | "routing_unavailable";

export type AssignedDriverEta = {
  arrivalAt: string | null;
  minutes: number | null;
  state: DriverEtaState;
};

const availableDriverStatuses = new Set<DriverStatus>(["available", "standby"]);
const unavailableVehicleStatuses = new Set<VehicleStatus>([
  "maintenance",
  "out_of_service"
]);

function isInCurrentShift(candidate: NearbyDriverCandidate, now: Date) {
  return (
    candidate.shiftStartedAt !== null &&
    candidate.shiftStartedAt.getTime() <= now.getTime() &&
    (candidate.shiftEndsAt === null ||
      candidate.shiftEndsAt.getTime() >= now.getTime())
  );
}

export function countNearbyAvailableDrivers({
  candidates,
  eventId,
  freshnessMinutes,
  now = new Date(),
  pickup,
  radiusKm,
  requiredCapacity
}: {
  candidates: NearbyDriverCandidate[];
  eventId: string;
  freshnessMinutes: number;
  now?: Date;
  pickup: GeoPoint | null;
  radiusKm: number;
  requiredCapacity: number;
}): number | null {
  if (!pickup) {
    return null;
  }

  return candidates.filter((candidate) => {
    if (
      candidate.eventId !== eventId ||
      !candidate.activeMembership ||
      !availableDriverStatuses.has(candidate.status) ||
      candidate.activeIncidentId ||
      !isInCurrentShift(candidate, now) ||
      !candidate.location ||
      !candidate.vehicle ||
      candidate.vehicle.eventId !== eventId ||
      unavailableVehicleStatuses.has(candidate.vehicle.status) ||
      (candidate.vehicle.currentDriverId !== null &&
        candidate.vehicle.currentDriverId !== candidate.driverId) ||
      candidate.vehicle.capacity < requiredCapacity
    ) {
      return false;
    }

    const ageMinutes =
      (now.getTime() - candidate.location.recordedAt.getTime()) / 60_000;

    return (
      ageMinutes >= 0 &&
      ageMinutes <= freshnessMinutes &&
      haversineDistanceKm(candidate.location, pickup) <= radiusKm
    );
  }).length;
}

export async function calculateAssignedDriverEta({
  driverAssigned,
  driverLocation,
  driverReady,
  now = new Date(),
  pickup,
  provider
}: {
  driverAssigned: boolean;
  driverLocation: GeoPoint | null;
  driverReady: boolean;
  now?: Date;
  pickup: GeoPoint | null;
  provider: RoutingProvider;
}): Promise<AssignedDriverEta> {
  if (driverReady) {
    return { arrivalAt: null, minutes: 0, state: "driver_ready" };
  }

  if (!driverAssigned) {
    return { arrivalAt: null, minutes: null, state: "driver_not_assigned" };
  }

  if (!driverLocation) {
    return {
      arrivalAt: null,
      minutes: null,
      state: "driver_location_unavailable"
    };
  }

  if (!pickup) {
    return {
      arrivalAt: null,
      minutes: null,
      state: "pickup_location_unavailable"
    };
  }

  try {
    const estimate: TravelEstimate = await provider.estimateTravelTime(
      driverLocation,
      pickup,
      { departureAt: now }
    );
    const durationSeconds = Math.max(0, estimate.durationSeconds);
    const minutes = Math.max(1, Math.ceil(durationSeconds / 60));

    return {
      arrivalAt: new Date(now.getTime() + durationSeconds * 1000).toISOString(),
      minutes,
      state: "available"
    };
  } catch {
    return {
      arrivalAt: null,
      minutes: null,
      state: "routing_unavailable"
    };
  }
}

export function getClientTransferState(status: TransferStatus) {
  if (status === "driver_arrived") {
    return "driver_ready" as const;
  }

  if (status === "passenger_on_board" || status === "in_progress") {
    return "in_progress" as const;
  }

  if (status === "completed") {
    return "completed" as const;
  }

  if (status === "rejected") {
    return "rejected" as const;
  }

  if (
    status === "assigned" ||
    status === "driver_en_route" ||
    status === "confirmed"
  ) {
    return "driver_on_the_way" as const;
  }

  return "driver_not_assigned" as const;
}
