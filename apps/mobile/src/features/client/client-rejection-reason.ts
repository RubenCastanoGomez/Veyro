const publicRejectionReasons = new Set([
  "no_available_driver",
  "vehicle_capacity_insufficient",
  "cannot_reach_pickup_in_time",
  "invalid_route_details",
  "operational_conflict",
  "other"
]);

export function getPublicRejectionReason(reason: string) {
  return publicRejectionReasons.has(reason) ? reason : "other";
}
