import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { IncidentStatus } from "@veyro/domain";

import type { Database } from "@/types/database";
import { getDriverStatusAfterIncident } from "./incident-resolution-status";

const activeTransferStatuses = [
  "assigned",
  "confirmed",
  "driver_en_route",
  "driver_arrived",
  "passenger_on_board",
  "in_progress"
] as const;

export async function updateIncidentStatusForCoordinator(input: {
  client: SupabaseClient<Database>;
  eventId: string;
  incidentId: string;
  status: Exclude<IncidentStatus, "open">;
  userId: string;
}) {
  const incidentResult = await input.client
    .from("incidents")
    .select("id,driver_id,event_id,transfer_id,status")
    .eq("id", input.incidentId)
    .eq("event_id", input.eventId)
    .maybeSingle();

  const incident = incidentResult.data;
  if (incidentResult.error || !incident) return null;

  const allowed =
    input.status === "under_review"
      ? incident.status === "open"
      : incident.status === "open" || incident.status === "under_review";
  if (!allowed) return null;

  const isClosed = input.status === "resolved" || input.status === "dismissed";
  const updated = await input.client
    .from("incidents")
    .update({
      resolved_at: isClosed ? new Date().toISOString() : null,
      resolved_by: isClosed ? input.userId : null,
      status: input.status
    })
    .eq("id", incident.id)
    .eq("event_id", input.eventId)
    .eq("status", incident.status)
    .select("id,status")
    .maybeSingle();
  if (updated.error || !updated.data) return null;

  if (isClosed && incident.driver_id) {
    const activeTransfer = await input.client
      .from("transfers")
      .select("status")
      .eq("event_id", input.eventId)
      .eq("assigned_driver_id", incident.driver_id)
      .in("status", [...activeTransferStatuses])
      .order("requested_pickup_at", { ascending: true })
      .limit(1)
      .maybeSingle();

    await input.client
      .from("drivers")
      .update({
        active_incident_id: null,
        status: getDriverStatusAfterIncident(activeTransfer.data?.status)
      })
      .eq("id", incident.driver_id)
      .eq("event_id", input.eventId)
      .eq("active_incident_id", incident.id);
  }

  if (incident.transfer_id) {
    await input.client.from("transfer_events").insert({
      actor_user_id: input.userId,
      event_type: "coordinator_intervention",
      metadata: { incident_id: incident.id, status: input.status },
      transfer_id: incident.transfer_id
    });
  }

  return {
    incidentId: incident.id,
    status: updated.data.status,
    transferId: incident.transfer_id
  };
}
