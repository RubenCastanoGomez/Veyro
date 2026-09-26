import type {
  DriverLocationUpdateRequest,
  DriverLocationUpdateResponse
} from "@veyro/api-contracts";

import { getSupabaseClient } from "@mobile/services/supabase";

const terminalTrackingErrors = new Set([
  "authentication_required",
  "active_driver_membership_required",
  "active_shift_required"
]);

export class DriverLocationAuthorizationError extends Error {
  constructor(readonly reason: string) {
    super(reason);
    this.name = "DriverLocationAuthorizationError";
  }
}

export function isDriverLocationAuthorizationError(error: unknown) {
  return error instanceof DriverLocationAuthorizationError;
}

export async function sendCurrentDriverLocation(
  eventId: string,
  point: DriverLocationUpdateRequest
) {
  const { data, error } = await getSupabaseClient().rpc(
    "update_current_driver_location",
    {
      target_accuracy_meters: point.accuracyMeters ?? null,
      target_event_id: eventId,
      target_heading_degrees: point.headingDegrees ?? null,
      target_installation_id: point.installationId,
      target_latitude: point.latitude,
      target_longitude: point.longitude,
      target_recorded_at: point.recordedAt,
      target_sequence: point.sequence,
      target_source: point.source,
      target_speed_mps: point.speedMetersPerSecond ?? null
    }
  );
  if (error) {
    const reason = [...terminalTrackingErrors].find((value) =>
      error.message.includes(value)
    );
    if (reason) throw new DriverLocationAuthorizationError(reason);
    throw new Error("driver_location_update_failed");
  }
  return data as DriverLocationUpdateResponse;
}
