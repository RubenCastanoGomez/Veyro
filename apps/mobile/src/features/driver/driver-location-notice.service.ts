import { LEGAL_DOCUMENT_VERSIONS } from "@veyro/domain";

import { getSupabaseClient } from "@mobile/services/supabase";

export async function hasAcknowledgedDriverLocationNotice(eventId: string) {
  const { data, error } = await getSupabaseClient()
    .from("legal_acceptances")
    .select("id")
    .eq("document_type", "driver_location_notice")
    .eq("document_version", LEGAL_DOCUMENT_VERSIONS.driverLocationNotice)
    .eq("action", "acknowledged")
    .eq("event_id", eventId)
    .limit(1)
    .maybeSingle();

  if (error) throw new Error("location_notice_check_failed");
  return Boolean(data);
}

export async function acknowledgeDriverLocationNotice(eventId: string) {
  const { error } = await getSupabaseClient().rpc(
    "acknowledge_legal_document",
    {
      target_document_type: "driver_location_notice",
      target_document_version: LEGAL_DOCUMENT_VERSIONS.driverLocationNotice,
      target_event_id: eventId,
      target_source: "mobile"
    }
  );

  if (error) throw new Error("location_notice_acknowledgement_failed");
}
