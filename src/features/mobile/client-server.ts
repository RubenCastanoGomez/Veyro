import "server-only";

import { createHash, randomUUID } from "node:crypto";

import type {
  ClientCreateTransferRequest,
  ClientCreateTransferResponse,
  ClientEventLocationDto,
  ClientHomeResponse,
  ClientTransferDto,
  ClientTransferPageResponse,
  ClientTransferPublicState
} from "@veyro/api-contracts";
import type { TransferStatus } from "@veyro/domain";
import { createTransferSchema, transferNotesSchema } from "@veyro/validation";

import { assignTransferAutomatically } from "@/features/operations/automatic-assignment";
import { requiresTransferCapacityReview } from "@/features/operations/capacity";
import { getClientTransferLiveStatusForActor } from "@/features/operations/client-transfer-live-status-server";
import { canClientEditTransferNotes } from "@/features/operations/transfer-notes";
import {
  mobileTransferColumns,
  type MobileTransferRow
} from "./transfer-select";
import type { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { MobileServerError } from "@/lib/mobile/server";

type AdminClient = ReturnType<typeof createSupabaseAdminClient>;

const activeStatuses = [
  "requested",
  "assigning",
  "assigned",
  "confirmed",
  "driver_en_route",
  "driver_arrived",
  "passenger_on_board",
  "in_progress",
  "needs_attention"
] as const;
const cancellableStatuses = new Set<TransferStatus>([
  "requested",
  "assigning",
  "assigned",
  "confirmed"
]);

function createRequestFingerprint(request: ClientCreateTransferRequest) {
  return createHash("sha256")
    .update(JSON.stringify(request, Object.keys(request).sort()))
    .digest("hex");
}

function publicState(
  status: MobileTransferRow["status"]
): ClientTransferPublicState {
  if (status === "driver_arrived") return "driver_ready";
  if (status === "passenger_on_board" || status === "in_progress") {
    return "in_progress";
  }
  if (status === "completed") return "completed";
  if (status === "cancelled") return "cancelled";
  if (status === "rejected") return "rejected";
  if (status === "needs_attention") return "needs_attention";
  if (["assigned", "confirmed", "driver_en_route"].includes(status)) {
    return "driver_on_the_way";
  }
  return "driver_not_assigned";
}

async function mapTransfers({
  admin,
  eventId,
  rows,
  userId,
  withLiveStatus = false
}: {
  admin: AdminClient;
  eventId: string;
  rows: MobileTransferRow[];
  userId: string;
  withLiveStatus?: boolean;
}): Promise<ClientTransferDto[]> {
  if (!rows.length) return [];
  const locationIds = Array.from(
    new Set(
      rows.flatMap((row) => [
        row.origin_location_id,
        row.destination_location_id
      ])
    )
  );
  const driverIds = Array.from(
    new Set(
      rows.flatMap((row) =>
        row.assigned_driver_id ? [row.assigned_driver_id] : []
      )
    )
  );
  const vehicleIds = Array.from(
    new Set(
      rows.flatMap((row) =>
        row.assigned_vehicle_id ? [row.assigned_vehicle_id] : []
      )
    )
  );
  const [locationsResult, driversResult, vehiclesResult] = await Promise.all([
    admin
      .from("event_locations")
      .select("id,name,address,formatted_address,latitude,longitude")
      .eq("event_id", eventId)
      .in("id", locationIds),
    driverIds.length
      ? admin
          .from("drivers")
          .select("id,user_id")
          .eq("event_id", eventId)
          .in("id", driverIds)
      : Promise.resolve({ data: [], error: null }),
    vehicleIds.length
      ? admin
          .from("vehicles")
          .select("id,make,model,plate")
          .eq("event_id", eventId)
          .in("id", vehicleIds)
      : Promise.resolve({ data: [], error: null })
  ]);
  if (locationsResult.error || driversResult.error || vehiclesResult.error) {
    throw new MobileServerError("not_found", 404);
  }
  const userIds = (driversResult.data ?? []).map((driver) => driver.user_id);
  const profilesResult = userIds.length
    ? await admin.from("profiles").select("id,full_name").in("id", userIds)
    : { data: [], error: null };
  if (profilesResult.error) throw new MobileServerError("not_found", 404);

  const locations = new Map(
    (locationsResult.data ?? []).map((row) => [row.id, row])
  );
  const drivers = new Map(
    (driversResult.data ?? []).map((row) => [row.id, row])
  );
  const profiles = new Map(
    (profilesResult.data ?? []).map((row) => [row.id, row])
  );
  const vehicles = new Map(
    (vehiclesResult.data ?? []).map((row) => [row.id, row])
  );
  const liveStatuses = withLiveStatus
    ? await Promise.all(
        rows.map((row) =>
          getClientTransferLiveStatusForActor({
            eventId,
            transferId: row.id,
            userId
          }).catch(() => null)
        )
      )
    : rows.map(() => null);

  return rows.map((row, index) => {
    const origin = locations.get(row.origin_location_id);
    const destination = locations.get(row.destination_location_id);
    if (!origin || !destination) throw new MobileServerError("not_found", 404);
    const driver = row.assigned_driver_id
      ? drivers.get(row.assigned_driver_id)
      : null;
    const profile = driver ? profiles.get(driver.user_id) : null;
    const vehicle = row.assigned_vehicle_id
      ? vehicles.get(row.assigned_vehicle_id)
      : null;
    const live = liveStatuses[index];

    return {
      airline: row.airline,
      assignedDriver: driver
        ? { name: profile?.full_name?.trim() || "Veyro Driver" }
        : null,
      assignedVehicle: vehicle
        ? { make: vehicle.make, model: vehicle.model, plate: vehicle.plate }
        : null,
      canCancel: cancellableStatuses.has(row.status),
      canEditNotes: canClientEditTransferNotes(row.status),
      destination: {
        address: destination.formatted_address ?? destination.address,
        id: destination.id,
        latitude: Number(destination.latitude),
        longitude: Number(destination.longitude),
        name: destination.name
      },
      driverArrivedAt: row.driver_arrived_at,
      estimatedDriverArrivalAt: live?.estimatedDriverArrivalAt ?? null,
      estimatedPickupAt: row.estimated_pickup_at,
      flightNumber: row.flight_number,
      flightOrigin: row.flight_origin,
      flightScheduledArrival: row.flight_scheduled_arrival,
      flightTerminal: row.flight_terminal,
      id: row.id,
      isFlightRelated: row.is_flight_related,
      luggageCount: row.luggage_count,
      nearbyAvailableDriversCount: live?.nearbyAvailableDriversCount ?? null,
      notes: row.notes,
      origin: {
        address: origin.formatted_address ?? origin.address,
        id: origin.id,
        latitude: Number(origin.latitude),
        longitude: Number(origin.longitude),
        name: origin.name
      },
      passengerCount: row.passenger_count,
      passengerReference: row.passenger_reference,
      publicState: publicState(row.status),
      rejectionReason: row.rejection_reason,
      requestedPickupAt: row.requested_pickup_at,
      status: row.status,
      timeline: [],
      updatedAt: row.updated_at
    } satisfies ClientTransferDto;
  });
}

export async function getClientLocations({
  admin,
  eventId
}: {
  admin: AdminClient;
  eventId: string;
}): Promise<ClientEventLocationDto[]> {
  const { data, error } = await admin
    .from("event_locations")
    .select(
      "id,name,address,formatted_address,latitude,longitude,instructions,type"
    )
    .eq("event_id", eventId)
    .eq("is_active", true)
    .order("name");
  if (error) throw new MobileServerError("not_found", 404);
  return (data ?? []).map((row) => ({
    address: row.formatted_address ?? row.address,
    id: row.id,
    instructions: row.instructions,
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    name: row.name,
    type: row.type
  }));
}

export async function getClientHome(input: {
  admin: AdminClient;
  eventId: string;
  userId: string;
}): Promise<ClientHomeResponse> {
  const { admin, eventId, userId } = input;
  const { data, error } = await admin
    .from("transfers")
    .select(mobileTransferColumns)
    .eq("event_id", eventId)
    .eq("client_id", userId)
    .in("status", [...activeStatuses])
    .order("requested_pickup_at", { ascending: true });
  if (error) throw new MobileServerError("not_found", 404);
  const rows = (data ?? []) as MobileTransferRow[];
  const mapped = await mapTransfers({
    admin,
    eventId,
    rows: rows.slice(0, 2),
    userId,
    withLiveStatus: true
  });
  const now = Date.now();
  const currentIndex = rows.findIndex(
    (row) => new Date(row.requested_pickup_at).getTime() <= now + 60 * 60 * 1000
  );
  const current =
    currentIndex >= 0
      ? (mapped[currentIndex] ?? mapped[0] ?? null)
      : (mapped[0] ?? null);
  const next = mapped.find((item) => item.id !== current?.id) ?? null;
  return {
    currentTransfer: current,
    nextTransfer: next,
    summary: {
      active: rows.filter((row) =>
        [
          "assigned",
          "confirmed",
          "driver_en_route",
          "driver_arrived",
          "passenger_on_board",
          "in_progress"
        ].includes(row.status)
      ).length,
      upcoming: rows.filter(
        (row) => new Date(row.requested_pickup_at).getTime() > now
      ).length
    }
  };
}

export async function getClientTransfers(input: {
  admin: AdminClient;
  cursor: string | null;
  eventId: string;
  mode: "active" | "history" | "upcoming";
  userId: string;
}): Promise<ClientTransferPageResponse> {
  const page = Math.max(0, Number.parseInt(input.cursor ?? "0", 10) || 0);
  const pageSize = 20;
  let query = input.admin
    .from("transfers")
    .select(mobileTransferColumns)
    .eq("event_id", input.eventId)
    .eq("client_id", input.userId);
  if (input.mode === "history") {
    query = query.in("status", [
      "completed",
      "cancelled",
      "rejected",
      "no_show"
    ]);
  } else if (input.mode === "active") {
    query = query.in("status", [...activeStatuses]);
  } else {
    query = query
      .in("status", [...activeStatuses])
      .gte("requested_pickup_at", new Date().toISOString());
  }
  const { data, error } = await query
    .order("requested_pickup_at", { ascending: input.mode !== "history" })
    .order("id", { ascending: true })
    .range(page * pageSize, page * pageSize + pageSize);
  if (error) throw new MobileServerError("not_found", 404);
  const rows = (data ?? []) as MobileTransferRow[];
  return {
    items: await mapTransfers({
      admin: input.admin,
      eventId: input.eventId,
      rows: rows.slice(0, pageSize),
      userId: input.userId
    }),
    nextCursor: rows.length > pageSize ? String(page + 1) : null
  };
}

export async function getClientTransfer(input: {
  admin: AdminClient;
  eventId: string;
  transferId: string;
  userId: string;
}) {
  const { data, error } = await input.admin
    .from("transfers")
    .select(mobileTransferColumns)
    .eq("id", input.transferId)
    .eq("event_id", input.eventId)
    .eq("client_id", input.userId)
    .maybeSingle();
  if (error || !data) throw new MobileServerError("not_found", 404);
  const [mapped] = await mapTransfers({
    admin: input.admin,
    eventId: input.eventId,
    rows: [data as MobileTransferRow],
    userId: input.userId,
    withLiveStatus: true
  });
  if (!mapped) throw new MobileServerError("not_found", 404);
  const timelineResult = await input.admin
    .from("transfer_events")
    .select("event_type,created_at")
    .eq("transfer_id", input.transferId)
    .order("created_at", { ascending: true });
  if (timelineResult.error) throw new MobileServerError("not_found", 404);
  const publicEvents = new Set([
    "transfer_created",
    "driver_assigned",
    "driver_confirmed",
    "driver_en_route",
    "driver_arrived",
    "passenger_on_board",
    "transfer_completed",
    "transfer_cancelled",
    "transfer_rejected"
  ]);
  return {
    ...mapped,
    timeline: (timelineResult.data ?? [])
      .filter((event) => publicEvents.has(event.event_type))
      .map((event) => ({ at: event.created_at, type: event.event_type }))
  };
}

export async function createClientTransfer(input: {
  admin: AdminClient;
  eventId: string;
  idempotencyKey: string;
  request: ClientCreateTransferRequest;
  userId: string;
}): Promise<ClientCreateTransferResponse> {
  const parsed = createTransferSchema.safeParse(input.request);
  if (!parsed.success || parsed.data.eventId !== input.eventId) {
    throw new MobileServerError("validation_failed", 400);
  }
  const requestFingerprint = createRequestFingerprint(parsed.data);
  const existing = await input.admin
    .from("mobile_driver_command_receipts")
    .select("command_type,entity_id,event_id,response")
    .eq("user_id", input.userId)
    .eq("idempotency_key", input.idempotencyKey)
    .maybeSingle();
  if (existing.data?.entity_id) {
    const response = existing.data.response as Record<string, unknown>;
    if (
      existing.data.command_type !== "client_create_transfer" ||
      existing.data.event_id !== input.eventId ||
      response.requestFingerprint !== requestFingerprint
    ) {
      throw new MobileServerError("conflict", 409);
    }
    const persisted = await input.admin
      .from("transfers")
      .select("id")
      .eq("id", existing.data.entity_id)
      .eq("event_id", input.eventId)
      .eq("client_id", input.userId)
      .maybeSingle();
    if (!persisted.data) {
      throw new MobileServerError("conflict", 409);
    }
    return { created: false, transferId: existing.data.entity_id };
  }

  const transferId = randomUUID();
  const receipt = await input.admin
    .from("mobile_driver_command_receipts")
    .insert({
      command_type: "client_create_transfer",
      entity_id: transferId,
      event_id: input.eventId,
      idempotency_key: input.idempotencyKey,
      response: { requestFingerprint, transferId },
      user_id: input.userId
    });
  if (receipt.error) {
    const raced = await input.admin
      .from("mobile_driver_command_receipts")
      .select("command_type,entity_id,event_id,response")
      .eq("user_id", input.userId)
      .eq("idempotency_key", input.idempotencyKey)
      .maybeSingle();
    if (raced.data?.entity_id) {
      const response = raced.data.response as Record<string, unknown>;
      if (
        raced.data.command_type === "client_create_transfer" &&
        raced.data.event_id === input.eventId &&
        response.requestFingerprint === requestFingerprint
      ) {
        const persisted = await input.admin
          .from("transfers")
          .select("id")
          .eq("id", raced.data.entity_id)
          .eq("event_id", input.eventId)
          .eq("client_id", input.userId)
          .maybeSingle();
        if (!persisted.data) {
          throw new MobileServerError("conflict", 409);
        }
        return { created: false, transferId: raced.data.entity_id };
      }
    }
    throw new MobileServerError("conflict", 409);
  }

  const locations = await input.admin
    .from("event_locations")
    .select("id")
    .eq("event_id", input.eventId)
    .eq("is_active", true)
    .in("id", [
      parsed.data.originLocationId,
      parsed.data.destinationLocationId
    ]);
  if (locations.error || (locations.data ?? []).length !== 2) {
    await input.admin
      .from("mobile_driver_command_receipts")
      .delete()
      .eq("user_id", input.userId)
      .eq("idempotency_key", input.idempotencyKey);
    throw new MobileServerError("validation_failed", 400);
  }
  const requestedPickupAt =
    parsed.data.pickupMode === "now"
      ? new Date().toISOString()
      : parsed.data.requestedPickupAt;
  if (!requestedPickupAt) throw new MobileServerError("validation_failed", 400);
  const requiresCapacityReview = requiresTransferCapacityReview(parsed.data);
  const inserted = await input.admin.from("transfers").insert({
    id: transferId,
    airline: parsed.data.airline,
    client_id: input.userId,
    destination_location_id: parsed.data.destinationLocationId,
    event_id: input.eventId,
    fits_standard_vehicle: parsed.data.fitsStandardVehicle,
    flight_number: parsed.data.flightNumber,
    flight_origin: parsed.data.flightOrigin,
    flight_scheduled_arrival: parsed.data.flightScheduledArrival,
    flight_terminal: parsed.data.flightTerminal,
    is_flight_related: parsed.data.isFlightRelated,
    luggage_count: parsed.data.luggageCount,
    notes: parsed.data.notes,
    origin_location_id: parsed.data.originLocationId,
    passenger_count: parsed.data.passengerCount,
    passenger_reference: parsed.data.passengerReference,
    priority: parsed.data.priority,
    requires_capacity_review: requiresCapacityReview,
    requested_pickup_at: requestedPickupAt,
    status: "requested"
  });
  if (inserted.error) {
    await input.admin
      .from("mobile_driver_command_receipts")
      .delete()
      .eq("user_id", input.userId)
      .eq("idempotency_key", input.idempotencyKey);
    throw new MobileServerError("conflict", 409);
  }
  await input.admin.from("transfer_events").insert({
    actor_user_id: input.userId,
    event_type: "transfer_created",
    metadata: { source: "mobile", requiresCapacityReview },
    transfer_id: transferId
  });
  try {
    await assignTransferAutomatically({
      actorUserId: input.userId,
      eventId: input.eventId,
      source: "transfer_created",
      transferId
    });
  } catch {
    await input.admin
      .from("transfers")
      .update({
        reassignment_reason: "assignment_service_unavailable",
        status: "needs_attention"
      })
      .eq("id", transferId)
      .eq("client_id", input.userId);
  }
  return { created: true, transferId };
}

export async function updateClientTransferNotes(input: {
  admin: AdminClient;
  eventId: string;
  expectedUpdatedAt: string;
  notes: string | null;
  transferId: string;
  userId: string;
}) {
  const parsed = transferNotesSchema.safeParse(input.notes);
  if (!parsed.success) throw new MobileServerError("validation_failed", 400);
  const transfer = await input.admin
    .from("transfers")
    .select("id,status,updated_at")
    .eq("id", input.transferId)
    .eq("event_id", input.eventId)
    .eq("client_id", input.userId)
    .maybeSingle();
  if (!transfer.data) throw new MobileServerError("not_found", 404);
  if (!canClientEditTransferNotes(transfer.data.status)) {
    throw new MobileServerError("forbidden", 403);
  }
  if (transfer.data.updated_at !== input.expectedUpdatedAt) {
    throw new MobileServerError("conflict", 409);
  }
  const updated = await input.admin
    .from("transfers")
    .update({ notes: parsed.data })
    .eq("id", input.transferId)
    .eq("event_id", input.eventId)
    .eq("client_id", input.userId)
    .eq("updated_at", input.expectedUpdatedAt)
    .select("updated_at")
    .maybeSingle();
  if (!updated.data) throw new MobileServerError("conflict", 409);
  await input.admin.from("transfer_events").insert({
    actor_user_id: input.userId,
    event_type: "transfer_note_updated",
    metadata: {
      actor_role: "client",
      has_note: Boolean(parsed.data),
      source: "mobile"
    },
    transfer_id: input.transferId
  });
  return { updatedAt: updated.data.updated_at };
}

export async function cancelClientTransfer(input: {
  admin: AdminClient;
  eventId: string;
  expectedUpdatedAt: string;
  transferId: string;
  userId: string;
}) {
  const transfer = await input.admin
    .from("transfers")
    .select("id,status,updated_at")
    .eq("id", input.transferId)
    .eq("event_id", input.eventId)
    .eq("client_id", input.userId)
    .maybeSingle();
  if (!transfer.data) throw new MobileServerError("not_found", 404);
  if (!cancellableStatuses.has(transfer.data.status)) {
    throw new MobileServerError("forbidden", 403);
  }
  if (transfer.data.updated_at !== input.expectedUpdatedAt) {
    throw new MobileServerError("conflict", 409);
  }
  const updated = await input.admin
    .from("transfers")
    .update({ status: "cancelled" })
    .eq("id", input.transferId)
    .eq("event_id", input.eventId)
    .eq("client_id", input.userId)
    .eq("updated_at", input.expectedUpdatedAt)
    .in("status", Array.from(cancellableStatuses))
    .select("updated_at")
    .maybeSingle();
  if (!updated.data) throw new MobileServerError("conflict", 409);
  await input.admin.from("transfer_events").insert({
    actor_user_id: input.userId,
    event_type: "transfer_cancelled",
    metadata: { source: "mobile" },
    transfer_id: input.transferId
  });
  return { updatedAt: updated.data.updated_at };
}
