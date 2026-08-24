import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type {
  CoordinatorDriverDto,
  CoordinatorIncidentPageResponse,
  CoordinatorLiveMapResponse,
  CoordinatorOverviewResponse,
  CoordinatorRejectTransferRequest,
  CoordinatorTransferDto,
  CoordinatorTransferPageResponse
} from "@veyro/api-contracts";
import {
  deriveDriverOperationalActivity,
  getDriverLocationFreshness,
  type IncidentStatus,
  type TransferStatus
} from "@veyro/domain";
import { transferNotesSchema } from "@veyro/validation";

import { assignTransferAutomatically } from "@/features/operations/automatic-assignment";
import { notifyRejectedTransferClient } from "@/features/operations/transfer-rejection";
import {
  isTransferRejectable,
  type TransferRejectionReason
} from "@/features/operations/transfer-rejection-shared";
import { MobileServerError } from "@/lib/mobile/server";
import type { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/types/database";
import {
  mobileTransferColumns,
  type MobileTransferRow
} from "./transfer-select";

type AdminClient = ReturnType<typeof createSupabaseAdminClient>;

const operationalTransferStatuses: TransferStatus[] = [
  "assigned",
  "confirmed",
  "driver_en_route",
  "driver_arrived",
  "passenger_on_board",
  "in_progress"
];

async function namesById(admin: AdminClient, ids: string[]) {
  if (!ids.length) return new Map<string, string>();
  const { data } = await admin
    .from("profiles")
    .select("id,full_name")
    .in("id", ids);
  return new Map(
    (data ?? []).map((row) => [row.id, row.full_name?.trim() || "Veyro user"])
  );
}

export async function getCoordinatorOverview({
  admin,
  eventId
}: {
  admin: AdminClient;
  eventId: string;
}): Promise<CoordinatorOverviewResponse> {
  const [transfers, shifts, incidents] = await Promise.all([
    admin.from("transfers").select("status").eq("event_id", eventId),
    admin
      .from("driver_shifts")
      .select("driver_id")
      .eq("event_id", eventId)
      .eq("status", "active"),
    admin
      .from("incidents")
      .select("status")
      .eq("event_id", eventId)
      .in("status", ["open", "under_review"])
  ]);
  if (transfers.error || shifts.error || incidents.error)
    throw new MobileServerError("not_found", 404);
  const statuses = (transfers.data ?? []).map((row) => row.status);
  return {
    activeDrivers: new Set((shifts.data ?? []).map((row) => row.driver_id))
      .size,
    activeTransfers: statuses.filter((status) =>
      operationalTransferStatuses.includes(status)
    ).length,
    needsAttention: statuses.filter((status) => status === "needs_attention")
      .length,
    openIncidents: (incidents.data ?? []).length,
    pendingTransfers: statuses.filter(
      (status) => status === "requested" || status === "assigning"
    ).length
  };
}

async function mapCoordinatorTransfers(
  admin: AdminClient,
  eventId: string,
  rows: MobileTransferRow[]
) {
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
      .select("id,name")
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
  if (locationsResult.error || driversResult.error || vehiclesResult.error)
    throw new MobileServerError("not_found", 404);
  const clientNames = await namesById(
    admin,
    rows.map((row) => row.client_id)
  );
  const driverNames = await namesById(
    admin,
    (driversResult.data ?? []).map((row) => row.user_id)
  );
  const contactIds = Array.from(
    new Set([
      ...rows.map((row) => row.client_id),
      ...(driversResult.data ?? []).map((row) => row.user_id)
    ])
  );
  const contactsResult = contactIds.length
    ? await admin.from("profiles").select("id,phone").in("id", contactIds)
    : { data: [], error: null };
  if (contactsResult.error) throw new MobileServerError("not_found", 404);
  const phones = new Map(
    (contactsResult.data ?? []).map((row) => [row.id, row.phone])
  );
  const locations = new Map(
    (locationsResult.data ?? []).map((row) => [row.id, row.name])
  );
  const drivers = new Map(
    (driversResult.data ?? []).map((row) => [row.id, row])
  );
  const vehicles = new Map(
    (vehiclesResult.data ?? []).map((row) => [row.id, row])
  );
  return rows.map((row) => {
    const driver = row.assigned_driver_id
      ? drivers.get(row.assigned_driver_id)
      : null;
    const vehicle = row.assigned_vehicle_id
      ? vehicles.get(row.assigned_vehicle_id)
      : null;
    return {
      assignedDriverName: driver
        ? (driverNames.get(driver.user_id) ?? null)
        : null,
      assignedVehicleLabel: vehicle
        ? `${vehicle.make} ${vehicle.model} · ${vehicle.plate}`
        : null,
      clientName: clientNames.get(row.client_id) ?? "Veyro client",
      clientPhone: phones.get(row.client_id) ?? null,
      destinationName: locations.get(row.destination_location_id) ?? "--",
      driverPhone: driver ? (phones.get(driver.user_id) ?? null) : null,
      flightNumber: row.flight_number,
      id: row.id,
      luggageCount: row.luggage_count,
      notes: row.notes,
      originName: locations.get(row.origin_location_id) ?? "--",
      passengerCount: row.passenger_count,
      passengerReference: row.passenger_reference,
      requestedPickupAt: row.requested_pickup_at,
      status: row.status,
      timeline: [],
      updatedAt: row.updated_at
    } satisfies CoordinatorTransferDto;
  });
}

export async function getCoordinatorTransfers(input: {
  admin: AdminClient;
  cursor: string | null;
  eventId: string;
  mode: "active" | "needs_attention" | "pending" | "recent";
}): Promise<CoordinatorTransferPageResponse> {
  const page = Math.max(0, Number.parseInt(input.cursor ?? "0", 10) || 0);
  const pageSize = 25;
  let query = input.admin
    .from("transfers")
    .select(mobileTransferColumns)
    .eq("event_id", input.eventId);
  if (input.mode === "active")
    query = query.in("status", operationalTransferStatuses);
  if (input.mode === "needs_attention")
    query = query.eq("status", "needs_attention");
  if (input.mode === "pending")
    query = query.in("status", ["requested", "assigning"]);
  const result = await query
    .order("updated_at", { ascending: false })
    .order("id")
    .range(page * pageSize, page * pageSize + pageSize);
  if (result.error) throw new MobileServerError("not_found", 404);
  const rows = (result.data ?? []) as MobileTransferRow[];
  return {
    items: await mapCoordinatorTransfers(
      input.admin,
      input.eventId,
      rows.slice(0, pageSize)
    ),
    nextCursor: rows.length > pageSize ? String(page + 1) : null
  };
}

export async function getCoordinatorTransfer(input: {
  admin: AdminClient;
  eventId: string;
  transferId: string;
}) {
  const result = await input.admin
    .from("transfers")
    .select(mobileTransferColumns)
    .eq("event_id", input.eventId)
    .eq("id", input.transferId)
    .maybeSingle();
  if (!result.data) throw new MobileServerError("not_found", 404);
  const [mapped] = await mapCoordinatorTransfers(input.admin, input.eventId, [
    result.data as MobileTransferRow
  ]);
  if (!mapped) throw new MobileServerError("not_found", 404);
  const timeline = await input.admin
    .from("transfer_events")
    .select("event_type,created_at")
    .eq("transfer_id", input.transferId)
    .order("created_at", { ascending: true });
  if (timeline.error) throw new MobileServerError("not_found", 404);
  return {
    ...mapped,
    timeline: (timeline.data ?? []).map((event) => ({
      at: event.created_at,
      type: event.event_type
    }))
  };
}

async function loadCoordinatorDrivers(
  admin: AdminClient,
  eventId: string
): Promise<CoordinatorDriverDto[]> {
  const [
    driversResult,
    shiftsResult,
    locationsResult,
    transfersResult,
    vehiclesResult
  ] = await Promise.all([
    admin
      .from("drivers")
      .select(
        "id,user_id,status,assigned_vehicle_id,standby_mode,active_incident_id"
      )
      .eq("event_id", eventId),
    admin
      .from("driver_shifts")
      .select("driver_id,started_at")
      .eq("event_id", eventId)
      .eq("status", "active"),
    admin
      .from("driver_locations")
      .select("driver_id,recorded_at")
      .eq("event_id", eventId),
    admin
      .from("transfers")
      .select("id,assigned_driver_id,status")
      .eq("event_id", eventId)
      .in("status", operationalTransferStatuses),
    admin.from("vehicles").select("id,make,model,plate").eq("event_id", eventId)
  ]);
  if (
    driversResult.error ||
    shiftsResult.error ||
    locationsResult.error ||
    transfersResult.error ||
    vehiclesResult.error
  )
    throw new MobileServerError("not_found", 404);
  const names = await namesById(
    admin,
    (driversResult.data ?? []).map((row) => row.user_id)
  );
  const profileResult = await admin
    .from("profiles")
    .select("id,phone")
    .in(
      "id",
      (driversResult.data ?? []).map((row) => row.user_id)
    );
  const phones = new Map(
    (profileResult.data ?? []).map((row) => [row.id, row.phone])
  );
  const shifts = new Map(
    (shiftsResult.data ?? []).map((row) => [row.driver_id, row])
  );
  const locations = new Map(
    (locationsResult.data ?? []).map((row) => [row.driver_id, row])
  );
  const transfers = new Map(
    (transfersResult.data ?? [])
      .filter((row) => row.assigned_driver_id)
      .map((row) => [row.assigned_driver_id as string, row])
  );
  const vehicles = new Map(
    (vehiclesResult.data ?? []).map((row) => [row.id, row])
  );
  return (driversResult.data ?? []).map((driver) => {
    const shift = shifts.get(driver.id) ?? null;
    const location = locations.get(driver.id) ?? null;
    const transfer = transfers.get(driver.id) ?? null;
    const freshness = getDriverLocationFreshness(location?.recorded_at ?? null);
    const vehicle = driver.assigned_vehicle_id
      ? vehicles.get(driver.assigned_vehicle_id)
      : null;
    return {
      activity: deriveDriverOperationalActivity({
        hasActiveIncident: Boolean(driver.active_incident_id),
        hasActiveShift: Boolean(shift),
        locationFreshness: freshness,
        standbyMode: driver.standby_mode,
        status: driver.status,
        transferStatus: transfer?.status ?? null
      }),
      currentTransferId: transfer?.id ?? null,
      freshness,
      id: driver.id,
      lastLocationAt: location?.recorded_at ?? null,
      name: names.get(driver.user_id) ?? "Veyro Driver",
      phone: phones.get(driver.user_id) ?? null,
      shiftStartedAt: shift?.started_at ?? null,
      status: driver.status,
      vehicleLabel: vehicle
        ? `${vehicle.make} ${vehicle.model} · ${vehicle.plate}`
        : null
    };
  });
}

export async function getCoordinatorDrivers(input: {
  admin: AdminClient;
  eventId: string;
}) {
  return loadCoordinatorDrivers(input.admin, input.eventId);
}

export async function getCoordinatorLiveMap(input: {
  admin: AdminClient;
  eventId: string;
}): Promise<CoordinatorLiveMapResponse> {
  const [drivers, locationsResult, currentLocationsResult] = await Promise.all([
    loadCoordinatorDrivers(input.admin, input.eventId),
    input.admin
      .from("event_locations")
      .select(
        "id,name,address,formatted_address,latitude,longitude,instructions,type"
      )
      .eq("event_id", input.eventId)
      .eq("is_active", true),
    input.admin
      .from("driver_locations")
      .select("driver_id,latitude,longitude,recorded_at")
      .eq("event_id", input.eventId)
  ]);
  if (locationsResult.error || currentLocationsResult.error)
    throw new MobileServerError("not_found", 404);
  const locationsByDriver = new Map(
    (currentLocationsResult.data ?? []).map((row) => [row.driver_id, row])
  );
  const transferIds = drivers.flatMap((driver) =>
    driver.currentTransferId ? [driver.currentTransferId] : []
  );
  const transferResult = transferIds.length
    ? await input.admin
        .from("transfers")
        .select("id,origin_location_id,destination_location_id")
        .eq("event_id", input.eventId)
        .in("id", transferIds)
    : { data: [], error: null };
  if (transferResult.error) throw new MobileServerError("not_found", 404);
  const eventLocations = new Map(
    (locationsResult.data ?? []).map((row) => [row.id, row.name])
  );
  const transfersById = new Map(
    (transferResult.data ?? []).map((row) => [row.id, row])
  );
  const activeDrivers = drivers.flatMap((driver) => {
    const location = locationsByDriver.get(driver.id);
    if (!driver.shiftStartedAt || !location || driver.activity === "off_shift")
      return [];
    const transfer = driver.currentTransferId
      ? transfersById.get(driver.currentTransferId)
      : null;
    return [
      {
        activity: driver.activity,
        activeTransferId: driver.currentTransferId,
        destinationName: transfer
          ? (eventLocations.get(transfer.destination_location_id) ?? null)
          : null,
        driverId: driver.id,
        freshness: driver.freshness,
        lastLocationAt: location.recorded_at,
        latitude: Number(location.latitude),
        longitude: Number(location.longitude),
        name: driver.name,
        originName: transfer
          ? (eventLocations.get(transfer.origin_location_id) ?? null)
          : null,
        phone: driver.phone,
        status: driver.status,
        vehicleLabel: driver.vehicleLabel
      }
    ];
  });
  return {
    drivers: activeDrivers,
    locations: (locationsResult.data ?? []).map((row) => ({
      address: row.formatted_address ?? row.address,
      id: row.id,
      instructions: row.instructions,
      latitude: Number(row.latitude),
      longitude: Number(row.longitude),
      name: row.name,
      type: row.type
    })),
    observedAt: new Date().toISOString()
  };
}

export async function getCoordinatorIncidents(input: {
  admin: AdminClient;
  cursor: string | null;
  eventId: string;
  mode: "open" | "recent" | "under_review";
}): Promise<CoordinatorIncidentPageResponse> {
  const page = Math.max(0, Number.parseInt(input.cursor ?? "0", 10) || 0);
  const pageSize = 25;
  let query = input.admin
    .from("incidents")
    .select("id,driver_id,transfer_id,type,description,status,created_at")
    .eq("event_id", input.eventId);
  if (input.mode === "open") query = query.eq("status", "open");
  if (input.mode === "under_review") query = query.eq("status", "under_review");
  const result = await query
    .order("created_at", { ascending: false })
    .range(page * pageSize, page * pageSize + pageSize);
  if (result.error) throw new MobileServerError("not_found", 404);
  const driverIds = (result.data ?? []).flatMap((row) =>
    row.driver_id ? [row.driver_id] : []
  );
  const driversResult = driverIds.length
    ? await input.admin
        .from("drivers")
        .select("id,user_id")
        .eq("event_id", input.eventId)
        .in("id", driverIds)
    : { data: [], error: null };
  const names = await namesById(
    input.admin,
    (driversResult.data ?? []).map((row) => row.user_id)
  );
  const drivers = new Map(
    (driversResult.data ?? []).map((row) => [row.id, row])
  );
  return {
    items: (result.data ?? []).slice(0, pageSize).map((row) => {
      const driver = row.driver_id ? drivers.get(row.driver_id) : null;
      return {
        createdAt: row.created_at,
        description: row.description,
        driverName: driver ? (names.get(driver.user_id) ?? null) : null,
        id: row.id,
        status: row.status,
        transferId: row.transfer_id,
        type: row.type
      };
    }),
    nextCursor: (result.data ?? []).length > pageSize ? String(page + 1) : null
  };
}

export async function getCoordinatorIncident(input: {
  admin: AdminClient;
  eventId: string;
  incidentId: string;
}) {
  const result = await input.admin
    .from("incidents")
    .select("id,driver_id,transfer_id,type,description,status,created_at")
    .eq("event_id", input.eventId)
    .eq("id", input.incidentId)
    .maybeSingle();
  if (!result.data) throw new MobileServerError("not_found", 404);
  const driverResult = result.data.driver_id
    ? await input.admin
        .from("drivers")
        .select("user_id")
        .eq("event_id", input.eventId)
        .eq("id", result.data.driver_id)
        .maybeSingle()
    : { data: null, error: null };
  const names = driverResult.data
    ? await namesById(input.admin, [driverResult.data.user_id])
    : new Map<string, string>();
  return {
    createdAt: result.data.created_at,
    description: result.data.description,
    driverName: driverResult.data
      ? (names.get(driverResult.data.user_id) ?? null)
      : null,
    id: result.data.id,
    status: result.data.status,
    transferId: result.data.transfer_id,
    type: result.data.type
  };
}

export async function updateCoordinatorNotes(input: {
  admin: AdminClient;
  eventId: string;
  expectedUpdatedAt: string;
  notes: string | null;
  transferId: string;
  userId: string;
}) {
  const parsed = transferNotesSchema.safeParse(input.notes);
  if (!parsed.success) throw new MobileServerError("validation_failed", 400);
  const updated = await input.admin
    .from("transfers")
    .update({ notes: parsed.data })
    .eq("id", input.transferId)
    .eq("event_id", input.eventId)
    .eq("updated_at", input.expectedUpdatedAt)
    .select("updated_at")
    .maybeSingle();
  if (!updated.data) throw new MobileServerError("conflict", 409);
  await input.admin.from("transfer_events").insert({
    actor_user_id: input.userId,
    event_type: "transfer_note_updated",
    metadata: {
      actor_role: "coordinator",
      has_note: Boolean(parsed.data),
      source: "mobile"
    },
    transfer_id: input.transferId
  });
  return { updatedAt: updated.data.updated_at };
}

export async function rejectCoordinatorTransfer(input: {
  admin: AdminClient;
  client: SupabaseClient<Database>;
  eventId: string;
  request: CoordinatorRejectTransferRequest;
  transferId: string;
}) {
  const transfer = await input.admin
    .from("transfers")
    .select("id,status,updated_at")
    .eq("id", input.transferId)
    .eq("event_id", input.eventId)
    .maybeSingle();
  if (!transfer.data || !isTransferRejectable(transfer.data.status))
    throw new MobileServerError("forbidden", 403);
  if (transfer.data.updated_at !== input.request.expectedUpdatedAt)
    throw new MobileServerError("conflict", 409);
  const result = await input.client.rpc("reject_attention_transfer", {
    target_event_id: input.eventId,
    target_rejection_note: input.request.note,
    target_rejection_reason: input.request.reason,
    target_transfer_id: input.transferId
  });
  if (result.error || !result.data)
    throw new MobileServerError("conflict", 409);
  void notifyRejectedTransferClient({
    fallbackLocale: "en",
    reason: input.request.reason as TransferRejectionReason,
    transfer: result.data
  })
    .then(async (delivery) => {
      await input.admin
        .from("transfers")
        .update({
          client_notification_error: delivery.error ?? null,
          client_notification_status: delivery.status,
          client_notified_at:
            delivery.status === "sent" ? new Date().toISOString() : null
        })
        .eq("id", input.transferId)
        .eq("event_id", input.eventId);
    })
    .catch(() => {});
  return { updatedAt: result.data.updated_at };
}

export async function updateCoordinatorIncident(input: {
  admin: AdminClient;
  eventId: string;
  incidentId: string;
  status: Exclude<IncidentStatus, "open">;
  userId: string;
}) {
  const updated = await input.admin
    .from("incidents")
    .update({
      resolved_at: ["resolved", "dismissed"].includes(input.status)
        ? new Date().toISOString()
        : null,
      resolved_by: ["resolved", "dismissed"].includes(input.status)
        ? input.userId
        : null,
      status: input.status
    })
    .eq("id", input.incidentId)
    .eq("event_id", input.eventId)
    .in("status", ["open", "under_review"])
    .select("id")
    .maybeSingle();
  if (!updated.data) throw new MobileServerError("conflict", 409);
  return { updatedAt: new Date().toISOString() };
}

export async function retryCoordinatorAssignment(input: {
  eventId: string;
  transferId: string;
  userId: string;
}) {
  const result = await assignTransferAutomatically({
    actorUserId: input.userId,
    eventId: input.eventId,
    source: "coordinator",
    transferId: input.transferId
  });
  return {
    assigned: result.status === "assigned",
    updatedAt: new Date().toISOString()
  };
}
