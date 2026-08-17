import type {
  DriverLocationUpdateRequest,
  DriverLocationUpdateResponse
} from "@veyro/api-contracts";

import { getSupabaseClient } from "@mobile/services/supabase";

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
  if (error) throw new Error(error.message);
  return data as DriverLocationUpdateResponse;
}
