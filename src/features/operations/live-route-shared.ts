import type { GeoPoint } from "@/lib/assignment-engine";
import type { TransferStatus } from "@/types/domain";

export const liveRouteTransferStatuses: TransferStatus[] = [
  "assigned",
  "confirmed",
  "driver_en_route",
  "driver_arrived",
  "passenger_on_board",
  "in_progress",
  "needs_attention"
];

export type LiveRouteStage = "to_dropoff" | "to_pickup";

export type LiveDriverRoute = {
  distanceMeters: number;
  driverId: string;
  durationSeconds: number;
  points: GeoPoint[];
  provider: string;
  stage: LiveRouteStage;
  trafficDelaySeconds?: number;
  transferId: string;
};

export function getLiveRouteStage(
  status: TransferStatus
): LiveRouteStage | null {
  if (
    status === "driver_arrived" ||
    status === "passenger_on_board" ||
    status === "in_progress"
  ) {
    return "to_dropoff";
  }

  if (
    status === "assigned" ||
    status === "confirmed" ||
    status === "driver_en_route" ||
    status === "needs_attention"
  ) {
    return "to_pickup";
  }

  return null;
}

export function getLiveRouteTarget<T>(
  status: TransferStatus,
  origin: T | null,
  destination: T | null
): T | null {
  const stage = getLiveRouteStage(status);

  if (stage === "to_pickup") {
    return origin;
  }

  if (stage === "to_dropoff") {
    return destination;
  }

  return null;
}

function routeStatusPriority(status: TransferStatus) {
  const priorities: Partial<Record<TransferStatus, number>> = {
    in_progress: 0,
    passenger_on_board: 1,
    driver_arrived: 2,
    driver_en_route: 3,
    confirmed: 4,
    assigned: 5,
    needs_attention: 6
  };

  return priorities[status] ?? Number.MAX_SAFE_INTEGER;
}

export function selectCurrentLiveRouteTransfer<
  T extends { requestedPickupAt: string; status: TransferStatus }
>(transfers: T[]): T | null {
  return (
    [...transfers].sort((left, right) => {
      const statusDifference =
        routeStatusPriority(left.status) - routeStatusPriority(right.status);

      if (statusDifference !== 0) {
        return statusDifference;
      }

      return (
        new Date(left.requestedPickupAt).getTime() -
        new Date(right.requestedPickupAt).getTime()
      );
    })[0] ?? null
  );
}
