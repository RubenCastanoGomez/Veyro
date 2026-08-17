import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  DriverAllowedTransferAction,
  DriverHomeResponse,
  DriverIncidentDto,
  DriverTransferDto,
  DriverTransferPageResponse,
  DriverVehicleDto
} from "@veyro/api-contracts";
import type { Database } from "@veyro/database-types";
import {
  deriveDriverOperationalActivity,
  getDriverLocationFreshness,
  type TransferStatus
} from "@veyro/domain";

type DriverRow = Pick<
  Database["public"]["Tables"]["drivers"]["Row"],
  | "active_incident_id"
  | "assigned_vehicle_id"
  | "id"
  | "last_location_updated_at"
  | "status"
  | "standby_mode"
>;

type TransferRow = Pick<
  Database["public"]["Tables"]["transfers"]["Row"],
  | "airline"
  | "assigned_vehicle_id"
  | "destination_location_id"
  | "estimated_arrival_at"
  | "estimated_pickup_at"
  | "flight_number"
  | "flight_origin"
  | "flight_scheduled_arrival"
  | "flight_terminal"
  | "id"
  | "is_flight_related"
  | "luggage_count"
  | "notes"
  | "origin_location_id"
  | "passenger_count"
  | "passenger_reference"
  | "requested_pickup_at"
  | "status"
>;

const activeTransferStatuses: TransferStatus[] = [
  "assigned",
  "confirmed",
  "driver_en_route",
  "driver_arrived",
  "passenger_on_board",
  "in_progress"
];

export class DriverServiceError extends Error {
  constructor(readonly code: string) {
    super(code);
    this.name = "DriverServiceError";
  }
}

function throwOnError(error: { message?: string } | null) {
  if (error)
    throw new DriverServiceError(error.message ?? "driver_service_failed");
}

function vehicleDto(
  row: Database["public"]["Tables"]["vehicles"]["Row"] | null
): DriverVehicleDto | null {
  return row
    ? {
        category: row.category,
        id: row.id,
        make: row.make,
        model: row.model,
        plate: row.plate
      }
    : null;
}

async function hydrateTransfers(
  client: SupabaseClient<Database>,
  eventId: string,
  rows: TransferRow[]
): Promise<DriverTransferDto[]> {
  if (rows.length === 0) return [];

  const locationIds = [
    ...new Set(
      rows.flatMap((row) => [
        row.origin_location_id,
        row.destination_location_id
      ])
    )
  ];
  const vehicleIds = [
    ...new Set(
      rows
        .map((row) => row.assigned_vehicle_id)
        .filter((id): id is string => Boolean(id))
    )
  ];

  const [
    { data: locations, error: locationError },
    { data: vehicles, error: vehicleError }
  ] = await Promise.all([
    client
      .from("event_locations")
      .select("id, name, address, latitude, longitude, instructions")
      .eq("event_id", eventId)
      .in("id", locationIds),
    vehicleIds.length
      ? client
          .from("vehicles")
          .select("id, plate, make, model, category")
          .eq("event_id", eventId)
          .in("id", vehicleIds)
      : Promise.resolve({ data: [], error: null })
  ]);

  throwOnError(locationError);
  throwOnError(vehicleError);
  const locationById = new Map(
    (locations ?? []).map((item) => [item.id, item])
  );
  const vehicleById = new Map((vehicles ?? []).map((item) => [item.id, item]));

  return Promise.all(
    rows.map(async (row) => {
      const origin = locationById.get(row.origin_location_id);
      const destination = locationById.get(row.destination_location_id);
      if (!origin || !destination)
        throw new DriverServiceError("transfer_location_unavailable");

      const { data: actions, error: actionError } = await client.rpc(
        "driver_allowed_transfer_actions",
        { target_event_id: eventId, target_transfer_id: row.id }
      );
      throwOnError(actionError);

      return {
        airline: row.airline,
        allowedActions: (actions ?? []) as DriverAllowedTransferAction[],
        assignedVehicle: vehicleDto(
          row.assigned_vehicle_id
            ? ((vehicleById.get(row.assigned_vehicle_id) as
                Database["public"]["Tables"]["vehicles"]["Row"] | undefined) ??
                null)
            : null
        ),
        destination: {
          address: destination.address,
          id: destination.id,
          instructions: destination.instructions,
          latitude: destination.latitude,
          longitude: destination.longitude,
          name: destination.name
        },
        estimatedArrivalAt: row.estimated_arrival_at,
        estimatedPickupAt: row.estimated_pickup_at,
        flightNumber: row.flight_number,
        flightOrigin: row.flight_origin,
        flightScheduledArrival: row.flight_scheduled_arrival,
        flightTerminal: row.flight_terminal,
        id: row.id,
        isFlightRelated: row.is_flight_related,
        luggageCount: row.luggage_count,
        notes: row.notes,
        origin: {
          address: origin.address,
          id: origin.id,
          instructions: origin.instructions,
          latitude: origin.latitude,
          longitude: origin.longitude,
          name: origin.name
        },
        passengerCount: row.passenger_count,
        passengerReference: row.passenger_reference,
        requestedPickupAt: row.requested_pickup_at,
        status: row.status
      };
    })
  );
}

const transferColumns =
  "id, origin_location_id, destination_location_id, requested_pickup_at, passenger_reference, passenger_count, luggage_count, is_flight_related, flight_number, airline, flight_scheduled_arrival, flight_terminal, flight_origin, status, assigned_vehicle_id, estimated_pickup_at, estimated_arrival_at, notes" as const;

const transferCursorSeparator = "|";

export function encodeDriverTransferCursor(
  row: Pick<TransferRow, "id" | "requested_pickup_at">
) {
  return row.requested_pickup_at + transferCursorSeparator + row.id;
}

export function decodeDriverTransferCursor(cursor: string) {
  const separatorIndex = cursor.lastIndexOf(transferCursorSeparator);
  const requestedPickupAt = cursor.slice(0, separatorIndex);
  const id = cursor.slice(separatorIndex + 1);
  if (
    separatorIndex < 1 ||
    !Number.isFinite(Date.parse(requestedPickupAt)) ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      id
    )
  ) {
    throw new DriverServiceError("invalid_transfer_cursor");
  }
  return { id, requestedPickupAt };
}

async function fetchOwnDriver(
  client: SupabaseClient<Database>,
  eventId: string
): Promise<DriverRow> {
  const { data, error } = await client
    .from("drivers")
    .select(
      "id, status, standby_mode, assigned_vehicle_id, active_incident_id, last_location_updated_at"
    )
    .eq("event_id", eventId)
    .maybeSingle();
  throwOnError(error);
  if (!data) throw new DriverServiceError("driver_profile_unavailable");
  return data;
}

export async function fetchDriverHome(
  client: SupabaseClient<Database>,
  eventId: string
): Promise<DriverHomeResponse> {
  const driver = await fetchOwnDriver(client, eventId);
  const now = new Date().toISOString();

  const [shiftResult, transferResult, incidentResult, vehicleResult] =
    await Promise.all([
      client
        .from("driver_shifts")
        .select("id, started_at, status")
        .eq("event_id", eventId)
        .eq("driver_id", driver.id)
        .eq("status", "active")
        .maybeSingle(),
      client
        .from("transfers")
        .select(transferColumns)
        .eq("event_id", eventId)
        .eq("assigned_driver_id", driver.id)
        .in("status", activeTransferStatuses)
        .order("requested_pickup_at", { ascending: true })
        .limit(12),
      driver.active_incident_id
        ? client
            .from("incidents")
            .select("id, transfer_id, type, description, status, created_at")
            .eq("event_id", eventId)
            .eq("driver_id", driver.id)
            .eq("id", driver.active_incident_id)
            .maybeSingle()
        : Promise.resolve({ data: null, error: null }),
      driver.assigned_vehicle_id
        ? client
            .from("vehicles")
            .select("id, plate, make, model, category")
            .eq("event_id", eventId)
            .eq("id", driver.assigned_vehicle_id)
            .maybeSingle()
        : Promise.resolve({ data: null, error: null })
    ]);

  [
    shiftResult.error,
    transferResult.error,
    incidentResult.error,
    vehicleResult.error
  ].forEach(throwOnError);
  const transfers = await hydrateTransfers(
    client,
    eventId,
    (transferResult.data ?? []) as TransferRow[]
  );
  const currentIndex = transfers.findIndex((item) =>
    activeTransferStatuses.includes(item.status)
  );
  const currentTransfer =
    currentIndex >= 0 ? (transfers[currentIndex] ?? null) : null;
  const nextTransfer =
    transfers.find(
      (item, index) => index !== currentIndex && item.requestedPickupAt >= now
    ) ?? null;
  const incident = incidentResult.data;

  return {
    activity: deriveDriverOperationalActivity({
      hasActiveIncident: Boolean(incident),
      locationFreshness: getDriverLocationFreshness(
        driver.last_location_updated_at
      ),
      hasActiveShift: Boolean(shiftResult.data),
      standbyMode: driver.standby_mode,
      status: driver.status,
      transferStatus: currentTransfer?.status ?? null
    }),
    activeIncident: incident
      ? {
          createdAt: incident.created_at,
          description: incident.description,
          id: incident.id,
          status: incident.status,
          transferId: incident.transfer_id,
          type: incident.type
        }
      : null,
    connectivity: "online",
    currentTransfer,
    driverId: driver.id,
    driverStatus: driver.status,
    lastLocationAt: driver.last_location_updated_at,
    nextTransfer,
    shift: shiftResult.data
      ? {
          durationSeconds: Math.max(
            0,
            Math.floor(
              (Date.now() - new Date(shiftResult.data.started_at).getTime()) /
                1000
            )
          ),
          id: shiftResult.data.id,
          startedAt: shiftResult.data.started_at,
          status: "active"
        }
      : null,
    vehicle: vehicleDto(
      vehicleResult.data as
        Database["public"]["Tables"]["vehicles"]["Row"] | null
    )
  };
}

export async function fetchDriverTransfers(
  client: SupabaseClient<Database>,
  eventId: string,
  mode: "active" | "history",
  cursor?: string | null
): Promise<DriverTransferPageResponse> {
  const driver = await fetchOwnDriver(client, eventId);
  let query = client
    .from("transfers")
    .select(transferColumns)
    .eq("event_id", eventId)
    .eq("assigned_driver_id", driver.id)
    .order("requested_pickup_at", { ascending: mode !== "history" })
    .order("id", { ascending: mode !== "history" })
    .limit(21);

  query =
    mode === "active"
      ? query.in("status", activeTransferStatuses)
      : query.in("status", ["completed", "cancelled", "rejected", "no_show"]);
  if (cursor) {
    const decoded = decodeDriverTransferCursor(cursor);
    const comparison = mode === "active" ? "gt" : "lt";
    query = query.or(
      `requested_pickup_at.${comparison}.${decoded.requestedPickupAt},and(requested_pickup_at.eq.${decoded.requestedPickupAt},id.${comparison}.${decoded.id})`
    );
  }

  const { data, error } = await query;
  throwOnError(error);
  const hasMore = (data?.length ?? 0) > 20;
  const rows = (data ?? []).slice(0, 20) as TransferRow[];
  const items = await hydrateTransfers(client, eventId, rows);
  return {
    items,
    nextCursor:
      hasMore && rows.at(-1) ? encodeDriverTransferCursor(rows.at(-1)!) : null
  };
}

export async function fetchDriverTransfer(
  client: SupabaseClient<Database>,
  eventId: string,
  transferId: string
) {
  const driver = await fetchOwnDriver(client, eventId);
  const { data, error } = await client
    .from("transfers")
    .select(transferColumns)
    .eq("event_id", eventId)
    .eq("assigned_driver_id", driver.id)
    .eq("id", transferId)
    .maybeSingle();
  throwOnError(error);
  if (!data) throw new DriverServiceError("transfer_unavailable");
  return (
    (await hydrateTransfers(client, eventId, [data as TransferRow]))[0] ?? null
  );
}

export async function fetchDriverIncidents(
  client: SupabaseClient<Database>,
  eventId: string
): Promise<DriverIncidentDto[]> {
  const driver = await fetchOwnDriver(client, eventId);
  const { data, error } = await client
    .from("incidents")
    .select("id, transfer_id, type, description, status, created_at")
    .eq("event_id", eventId)
    .eq("driver_id", driver.id)
    .order("created_at", { ascending: false })
    .limit(50);
  throwOnError(error);
  return (data ?? []).map((item) => ({
    createdAt: item.created_at,
    description: item.description,
    id: item.id,
    status: item.status,
    transferId: item.transfer_id,
    type: item.type
  }));
}

export async function startDriverShift(
  client: SupabaseClient<Database>,
  eventId: string
) {
  const { data, error } = await client.rpc("start_driver_shift", {
    target_event_id: eventId
  });
  throwOnError(error);
  return data;
}

export async function endDriverShift(
  client: SupabaseClient<Database>,
  eventId: string
) {
  const { data, error } = await client.rpc("end_driver_shift", {
    target_event_id: eventId
  });
  throwOnError(error);
  return data;
}

export async function transitionDriverTransfer(
  client: SupabaseClient<Database>,
  input: {
    eventId: string;
    expectedStatus: TransferStatus;
    idempotencyKey: string;
    nextStatus: TransferStatus;
    transferId: string;
  }
) {
  const { data, error } = await client.rpc(
    "mobile_driver_transition_transfer",
    {
      expected_status: input.expectedStatus,
      next_status: input.nextStatus,
      target_event_id: input.eventId,
      target_idempotency_key: input.idempotencyKey,
      target_transfer_id: input.transferId
    }
  );
  throwOnError(error);
  return data;
}

export async function createDriverIncident(
  client: SupabaseClient<Database>,
  input: {
    clientMutationId: string;
    description: string;
    eventId: string;
    transferId?: string | null;
    type: string;
  }
) {
  const { data, error } = await client.rpc("mobile_driver_create_incident", {
    target_description: input.description,
    target_event_id: input.eventId,
    target_idempotency_key: input.clientMutationId,
    target_transfer_id: input.transferId ?? null,
    target_type: input.type
  });
  throwOnError(error);
  return data;
}
