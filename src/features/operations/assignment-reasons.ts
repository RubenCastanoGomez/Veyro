const assignmentFailureReasonKeys = new Set([
  "arrival_too_late",
  "assignment_service_unavailable",
  "capacity_review_required",
  "concurrent_schedule_conflict",
  "conflict",
  "driver_incident",
  "driver_location_missing",
  "driver_location_stale",
  "driver_off_shift",
  "driver_unavailable",
  "driver_without_vehicle",
  "dropoff_missing_coordinates",
  "invalid_transfer_locations",
  "no_compatible_candidate",
  "no_drivers_available",
  "pickup_missing_coordinates",
  "provider_not_configured",
  "routing_invalid_response",
  "routing_rate_limited",
  "routing_unavailable",
  "schedule_conflict",
  "stale_location",
  "vehicle_capacity",
  "vehicle_not_found",
  "vehicle_unavailable"
]);

const legacyAssignmentFailureReasons: Record<string, string> = {
  "no driver is available with fresh location and compatible vehicle.":
    "no_drivers_available"
};

export function normalizeAssignmentFailureReason(reason: string) {
  const trimmedReason = reason.trim();
  const legacyKey = legacyAssignmentFailureReasons[trimmedReason.toLowerCase()];

  if (legacyKey) {
    return legacyKey;
  }

  const normalizedReason = trimmedReason
    .toLowerCase()
    .replaceAll(" ", "_")
    .replace(/[^a-z0-9_]/g, "");

  return assignmentFailureReasonKeys.has(normalizedReason)
    ? normalizedReason
    : "no_compatible_candidate";
}
