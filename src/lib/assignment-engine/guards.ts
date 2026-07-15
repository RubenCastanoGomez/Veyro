import type { GeoPoint } from "./types";

type AutomaticTransferGuardInput = {
  assignedDriverId: string | null;
  status: string;
};

export function hasValidCoordinates(
  location: GeoPoint | null | undefined
): location is GeoPoint {
  return Boolean(
    location &&
    Number.isFinite(location.latitude) &&
    location.latitude >= -90 &&
    location.latitude <= 90 &&
    Number.isFinite(location.longitude) &&
    location.longitude >= -180 &&
    location.longitude <= 180
  );
}

export function getCoordinateFailureReason(
  pickup: GeoPoint | null | undefined,
  dropoff: GeoPoint | null | undefined
): "dropoff_missing_coordinates" | "pickup_missing_coordinates" | null {
  if (!hasValidCoordinates(pickup)) {
    return "pickup_missing_coordinates";
  }

  if (!hasValidCoordinates(dropoff)) {
    return "dropoff_missing_coordinates";
  }

  return null;
}

export function isAutomaticTransferEligible({
  assignedDriverId,
  status
}: AutomaticTransferGuardInput): boolean {
  return (
    !assignedDriverId &&
    ["requested", "assigning", "needs_attention"].includes(status)
  );
}
