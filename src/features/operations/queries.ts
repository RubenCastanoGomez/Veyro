import { requireRole } from "@/features/auth/guards";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { buildOperationalAlerts, type OperationalAlert } from "./alerts";
import { buildOperationsMetrics, type OperationsMetrics } from "./metrics";
import {
  buildDriverShiftMetrics,
  type DriverShiftMetrics
} from "./driver-shifts";
import type {
  DriverRow,
  DriverShiftRow,
  EventRow,
  EventInvitationRow,
  IncidentRow,
  LocationRow,
  TransferEventRow,
  TransferRow,
  VehicleRow
} from "./types";

export type CoordinatorEventContext = {
  driverInvitations: EventInvitationRow[];
  drivers: DriverRow[];
  events: EventRow[];
  locations: LocationRow[];
  selectedEvent: EventRow | null;
  vehicles: VehicleRow[];
};

export type ClientTransferContext = {
  events: EventRow[];
  locations: LocationRow[];
  selectedEvent: EventRow | null;
  transfers: TransferRow[];
};

export type TransferDetailsContext = {
  drivers: DriverRow[];
  events: EventRow[];
  history: TransferEventRow[];
  locations: LocationRow[];
  transfer: TransferRow | null;
  vehicles: VehicleRow[];
};

export type CoordinatorAlertsContext = CoordinatorEventContext & {
  alerts: OperationalAlert[];
  incidents: IncidentRow[];
  transfers: TransferRow[];
};

export type CoordinatorIncidentsContext = CoordinatorEventContext & {
  incidents: IncidentRow[];
  transfers: TransferRow[];
};

export type CoordinatorLiveMapContext = CoordinatorEventContext & {
  activeShifts: DriverShiftRow[];
  transfers: TransferRow[];
};

export type CoordinatorDriverDetailsContext = CoordinatorEventContext & {
  driver: DriverRow | null;
  incidents: IncidentRow[];
  transfers: TransferRow[];
};

export type CoordinatorLocationDetailsContext = CoordinatorEventContext & {
  location: LocationRow | null;
  relatedTransfers: TransferRow[];
};

export type CoordinatorMetricsContext = CoordinatorEventContext & {
  driverShiftMetrics: DriverShiftMetrics;
  metrics: OperationsMetrics;
  transferEvents: TransferEventRow[];
  transfers: TransferRow[];
};

export type CoordinatorVehicleDetailsContext = CoordinatorEventContext & {
  assignedDriver: DriverRow | null;
  transfers: TransferRow[];
  vehicle: VehicleRow | null;
};

export async function getCoordinatorEventContext(
  requestedEventId?: string
): Promise<CoordinatorEventContext> {
  const profile = await requireRole(["coordinator"]);
  const supabase = await createSupabaseServerClient();
  const selectedEventId = profile.activeEvent?.id ?? requestedEventId ?? null;
  const { data: selectedEvent } = selectedEventId
    ? await supabase
        .from("events")
        .select("*")
        .eq("id", selectedEventId)
        .maybeSingle()
    : { data: null };
  const safeEvents = selectedEvent ? [selectedEvent] : [];

  if (!selectedEvent) {
    return {
      drivers: [],
      driverInvitations: [],
      events: safeEvents,
      locations: [],
      selectedEvent: null,
      vehicles: []
    };
  }

  const [locationsResult, vehiclesResult, driversResult, invitationsResult] =
    await Promise.all([
      supabase
        .from("event_locations")
        .select("*")
        .eq("event_id", selectedEvent.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("vehicles")
        .select("*")
        .eq("event_id", selectedEvent.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("drivers")
        .select("*")
        .eq("event_id", selectedEvent.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("event_invitations")
        .select(
          "id,event_id,organization_id,email,normalized_email,role,status,expires_at,invited_by,accepted_by,accepted_at,revoked_at,last_sent_at,email_delivery_status,email_delivery_error,resend_count,preferred_locale,metadata,created_at,updated_at"
        )
        .eq("event_id", selectedEvent.id)
        .eq("role", "driver")
        .order("created_at", { ascending: false })
    ]);

  return {
    driverInvitations: invitationsResult.data ?? [],
    drivers: driversResult.data ?? [],
    events: safeEvents,
    locations: locationsResult.data ?? [],
    selectedEvent,
    vehicles: vehiclesResult.data ?? []
  };
}

export async function getDriverDashboardContext() {
  const profile = await requireRole(["driver"]);
  const supabase = await createSupabaseServerClient();
  const activeEventId = profile.activeEvent?.id;

  const { data: drivers } = await supabase
    .from("drivers")
    .select("*")
    .eq("user_id", profile.id)
    .eq("event_id", activeEventId ?? "")
    .order("created_at", { ascending: false });

  const driver = drivers?.[0] ?? null;

  if (!driver) {
    return {
      currentShift: null,
      driver: null,
      event: null,
      incidents: [],
      locations: [],
      recentShifts: [],
      transfers: [],
      vehicle: null
    };
  }

  const [
    vehicleResult,
    eventResult,
    transfersResult,
    locationsResult,
    incidentsResult,
    currentShiftResult,
    recentShiftsResult
  ] = await Promise.all([
    driver.assigned_vehicle_id
      ? supabase
          .from("vehicles")
          .select("*")
          .eq("id", driver.assigned_vehicle_id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    supabase.from("events").select("*").eq("id", driver.event_id).maybeSingle(),
    supabase
      .from("transfers")
      .select("*")
      .eq("assigned_driver_id", driver.id)
      .order("requested_pickup_at", { ascending: true }),
    supabase
      .from("event_locations")
      .select("*")
      .eq("event_id", driver.event_id),
    supabase
      .from("incidents")
      .select("*")
      .eq("driver_id", driver.id)
      .eq("event_id", driver.event_id)
      .order("created_at", { ascending: false })
      .limit(5),
    supabase
      .from("driver_shifts")
      .select("*")
      .eq("event_id", driver.event_id)
      .eq("driver_id", driver.id)
      .eq("status", "active")
      .maybeSingle(),
    supabase
      .from("driver_shifts")
      .select("*")
      .eq("event_id", driver.event_id)
      .eq("driver_id", driver.id)
      .order("started_at", { ascending: false })
      .limit(5)
  ]);

  return {
    currentShift: currentShiftResult.data,
    driver,
    event: eventResult.data,
    incidents: incidentsResult.data ?? [],
    locations: locationsResult.data ?? [],
    recentShifts: recentShiftsResult.data ?? [],
    transfers: transfersResult.data ?? [],
    vehicle: vehicleResult.data
  };
}

export async function getClientTransferContext(
  requestedEventId?: string
): Promise<ClientTransferContext> {
  const profile = await requireRole(["client"]);
  const supabase = await createSupabaseServerClient();
  const selectedEventId = profile.activeEvent?.id ?? requestedEventId ?? null;
  const { data: selectedEvent } = selectedEventId
    ? await supabase
        .from("events")
        .select("*")
        .eq("id", selectedEventId)
        .maybeSingle()
    : { data: null };
  const safeEvents = selectedEvent ? [selectedEvent] : [];

  const [locationsResult, transfersResult] = await Promise.all([
    selectedEvent
      ? supabase
          .from("event_locations")
          .select("*")
          .eq("event_id", selectedEvent.id)
          .eq("is_active", true)
          .order("name", { ascending: true })
      : Promise.resolve({ data: [] as LocationRow[] }),
    supabase
      .from("transfers")
      .select("*")
      .eq("event_id", selectedEvent?.id ?? "")
      .eq("client_id", profile.id)
      .order("created_at", { ascending: false })
  ]);

  return {
    events: safeEvents,
    locations: locationsResult.data ?? [],
    selectedEvent,
    transfers: transfersResult.data ?? []
  };
}

export async function getTransferDetailsContext(
  transferId: string
): Promise<TransferDetailsContext> {
  const profile = await requireRole(["client", "driver", "coordinator"]);
  const supabase = await createSupabaseServerClient();

  const { data: transfer } = await supabase
    .from("transfers")
    .select("*")
    .eq("id", transferId)
    .eq("event_id", profile.activeEvent?.id ?? "")
    .maybeSingle();

  if (!transfer) {
    return {
      drivers: [],
      events: [],
      history: [],
      locations: [],
      transfer: null,
      vehicles: []
    };
  }

  const [
    eventsResult,
    locationsResult,
    vehiclesResult,
    driversResult,
    historyResult
  ] = await Promise.all([
    supabase.from("events").select("*").eq("id", transfer.event_id),
    supabase
      .from("event_locations")
      .select("*")
      .eq("event_id", transfer.event_id),
    supabase.from("vehicles").select("*").eq("event_id", transfer.event_id),
    supabase.from("drivers").select("*").eq("event_id", transfer.event_id),
    supabase
      .from("transfer_events")
      .select("*")
      .eq("transfer_id", transfer.id)
      .order("created_at", { ascending: false })
  ]);

  return {
    drivers: driversResult.data ?? [],
    events: eventsResult.data ?? [],
    history: historyResult.data ?? [],
    locations: locationsResult.data ?? [],
    transfer,
    vehicles: vehiclesResult.data ?? []
  };
}

export async function getCoordinatorTransfersContext(
  requestedEventId?: string
): Promise<CoordinatorEventContext & { transfers: TransferRow[] }> {
  const context = await getCoordinatorEventContext(requestedEventId);
  const supabase = await createSupabaseServerClient();

  if (!context.selectedEvent) {
    return { ...context, transfers: [] };
  }

  const { data: transfers } = await supabase
    .from("transfers")
    .select("*")
    .eq("event_id", context.selectedEvent.id)
    .order("requested_pickup_at", { ascending: true });

  return {
    ...context,
    transfers: transfers ?? []
  };
}

export async function getCoordinatorDriverDetailsContext(
  driverId: string
): Promise<CoordinatorDriverDetailsContext> {
  const profile = await requireRole(["coordinator"]);
  const supabase = await createSupabaseServerClient();
  const { data: driver } = await supabase
    .from("drivers")
    .select("*")
    .eq("id", driverId)
    .eq("event_id", profile.activeEvent?.id ?? "")
    .maybeSingle();

  if (!driver) {
    return {
      driver: null,
      driverInvitations: [],
      drivers: [],
      events: [],
      incidents: [],
      locations: [],
      selectedEvent: null,
      transfers: [],
      vehicles: []
    };
  }

  const context = await getCoordinatorTransfersContext();
  const { data: incidents } = await supabase
    .from("incidents")
    .select("*")
    .eq("event_id", driver.event_id)
    .eq("driver_id", driver.id)
    .order("created_at", { ascending: false });

  return {
    ...context,
    driver,
    incidents: incidents ?? [],
    transfers: context.transfers.filter(
      (transfer) => transfer.assigned_driver_id === driver.id
    )
  };
}

export async function getCoordinatorLocationDetailsContext(
  locationId: string
): Promise<CoordinatorLocationDetailsContext> {
  const profile = await requireRole(["coordinator"]);
  const supabase = await createSupabaseServerClient();
  const { data: location } = await supabase
    .from("event_locations")
    .select("*")
    .eq("id", locationId)
    .eq("event_id", profile.activeEvent?.id ?? "")
    .maybeSingle();

  if (!location) {
    return {
      driverInvitations: [],
      drivers: [],
      events: [],
      location: null,
      locations: [],
      relatedTransfers: [],
      selectedEvent: null,
      vehicles: []
    };
  }

  const context = await getCoordinatorTransfersContext();

  return {
    ...context,
    location,
    relatedTransfers: context.transfers.filter(
      (transfer) =>
        transfer.origin_location_id === location.id ||
        transfer.destination_location_id === location.id
    )
  };
}

export async function getCoordinatorVehicleDetailsContext(
  vehicleId: string
): Promise<CoordinatorVehicleDetailsContext> {
  const profile = await requireRole(["coordinator"]);
  const supabase = await createSupabaseServerClient();
  const { data: vehicle } = await supabase
    .from("vehicles")
    .select("*")
    .eq("id", vehicleId)
    .eq("event_id", profile.activeEvent?.id ?? "")
    .maybeSingle();

  if (!vehicle) {
    return {
      assignedDriver: null,
      driverInvitations: [],
      drivers: [],
      events: [],
      locations: [],
      selectedEvent: null,
      transfers: [],
      vehicle: null,
      vehicles: []
    };
  }

  const context = await getCoordinatorTransfersContext();

  return {
    ...context,
    assignedDriver: vehicle.current_driver_id
      ? (context.drivers.find(
          (driver) => driver.id === vehicle.current_driver_id
        ) ?? null)
      : null,
    transfers: context.transfers.filter(
      (transfer) => transfer.assigned_vehicle_id === vehicle.id
    ),
    vehicle
  };
}

export async function getCoordinatorAlertsContext(
  requestedEventId?: string
): Promise<CoordinatorAlertsContext> {
  const context = await getCoordinatorEventContext(requestedEventId);
  const supabase = await createSupabaseServerClient();

  if (!context.selectedEvent) {
    return { ...context, alerts: [], incidents: [], transfers: [] };
  }

  const [transfersResult, incidentsResult] = await Promise.all([
    supabase
      .from("transfers")
      .select("*")
      .eq("event_id", context.selectedEvent.id)
      .order("requested_pickup_at", { ascending: true }),
    supabase
      .from("incidents")
      .select("*")
      .eq("event_id", context.selectedEvent.id)
      .in("status", ["open", "under_review"])
      .order("created_at", { ascending: false })
  ]);

  const transfers = transfersResult.data ?? [];
  const incidents = incidentsResult.data ?? [];
  const alerts = buildOperationalAlerts({
    drivers: context.drivers.map((driver) => ({
      activeIncidentId: driver.active_incident_id,
      assignedVehicleId: driver.assigned_vehicle_id,
      id: driver.id,
      lastLocationUpdatedAt: driver.last_location_updated_at,
      status: driver.status
    })),
    incidents: incidents.map((incident) => ({
      description: incident.description,
      driverId: incident.driver_id,
      id: incident.id,
      status: incident.status,
      transferId: incident.transfer_id,
      type: incident.type
    })),
    transfers: transfers.map((transfer) => ({
      assignedDriverId: transfer.assigned_driver_id,
      estimatedPickupAt: transfer.estimated_pickup_at,
      id: transfer.id,
      passengerReference: transfer.passenger_reference,
      priority: transfer.priority,
      reassignmentReason: transfer.reassignment_reason,
      requestedPickupAt: transfer.requested_pickup_at,
      status: transfer.status
    })),
    vehicles: context.vehicles.map((vehicle) => ({
      id: vehicle.id,
      plate: vehicle.plate,
      status: vehicle.status
    }))
  });

  return {
    ...context,
    alerts,
    incidents,
    transfers
  };
}

export async function getCoordinatorIncidentsContext(
  requestedEventId?: string
): Promise<CoordinatorIncidentsContext> {
  const context = await getCoordinatorEventContext(requestedEventId);
  const supabase = await createSupabaseServerClient();

  if (!context.selectedEvent) {
    return { ...context, incidents: [], transfers: [] };
  }

  const [incidentsResult, transfersResult] = await Promise.all([
    supabase
      .from("incidents")
      .select("*")
      .eq("event_id", context.selectedEvent.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("transfers")
      .select("*")
      .eq("event_id", context.selectedEvent.id)
      .order("requested_pickup_at", { ascending: true })
  ]);

  return {
    ...context,
    incidents: incidentsResult.data ?? [],
    transfers: transfersResult.data ?? []
  };
}

export async function getCoordinatorLiveMapContext(
  requestedEventId?: string
): Promise<CoordinatorLiveMapContext> {
  const context = await getCoordinatorEventContext(requestedEventId);
  const supabase = await createSupabaseServerClient();

  if (!context.selectedEvent) {
    return { ...context, activeShifts: [], transfers: [] };
  }

  const [transfersResult, activeShiftsResult] = await Promise.all([
    supabase
      .from("transfers")
      .select("*")
      .eq("event_id", context.selectedEvent.id)
      .in("status", [
        "requested",
        "assigning",
        "assigned",
        "confirmed",
        "driver_en_route",
        "driver_arrived",
        "passenger_on_board",
        "in_progress",
        "needs_attention"
      ])
      .order("requested_pickup_at", { ascending: true }),
    supabase
      .from("driver_shifts")
      .select("*")
      .eq("event_id", context.selectedEvent.id)
      .eq("status", "active")
  ]);

  return {
    ...context,
    activeShifts: activeShiftsResult.data ?? [],
    transfers: transfersResult.data ?? []
  };
}

export async function getCoordinatorMetricsContext(
  requestedEventId?: string
): Promise<CoordinatorMetricsContext> {
  const context = await getCoordinatorEventContext(requestedEventId);
  const supabase = await createSupabaseServerClient();

  if (!context.selectedEvent) {
    return {
      ...context,
      driverShiftMetrics: buildDriverShiftMetrics({
        driverLabels: new Map(),
        driversCount: 0,
        shifts: [],
        timeZone: "UTC"
      }),
      metrics: buildOperationsMetrics({
        drivers: [],
        events: [],
        locations: [],
        transfers: [],
        vehicles: []
      }),
      transferEvents: [],
      transfers: []
    };
  }

  const [transfersResult, shiftsResult, profilesResult] = await Promise.all([
    supabase
      .from("transfers")
      .select("*")
      .eq("event_id", context.selectedEvent.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("driver_shifts")
      .select("*")
      .eq("event_id", context.selectedEvent.id)
      .order("started_at", { ascending: false }),
    context.drivers.length > 0
      ? supabase
          .from("profiles")
          .select("id,full_name")
          .in(
            "id",
            context.drivers.map((driver) => driver.user_id)
          )
      : Promise.resolve({
          data: [] as { full_name: string | null; id: string }[]
        })
  ]);
  const transfers = transfersResult.data;
  const safeTransfers = transfers ?? [];
  const transferIds = safeTransfers.map((transfer) => transfer.id);
  const transferEventsResult =
    transferIds.length > 0
      ? await supabase
          .from("transfer_events")
          .select("*")
          .in("transfer_id", transferIds)
          .order("created_at", { ascending: true })
      : { data: [] as TransferEventRow[] };
  const transferEvents = transferEventsResult.data ?? [];
  const profileNameById = new Map(
    (profilesResult.data ?? []).map((profile) => [
      profile.id,
      profile.full_name
    ])
  );
  const driverLabels = new Map(
    context.drivers.map((driver) => [
      driver.id,
      profileNameById.get(driver.user_id) ?? `${driver.user_id.slice(0, 8)}...`
    ])
  );
  const driverShiftMetrics = buildDriverShiftMetrics({
    driverLabels,
    driversCount: context.drivers.length,
    shifts: (shiftsResult.data ?? []).map((shift) => ({
      driverId: shift.driver_id,
      endedAt: shift.ended_at,
      id: shift.id,
      startedAt: shift.started_at,
      status: shift.status
    })),
    timeZone: context.selectedEvent.timezone
  });
  const metrics = buildOperationsMetrics({
    drivers: context.drivers.map((driver) => ({
      id: driver.id,
      label: `${driver.user_id.slice(0, 8)}...`
    })),
    events: transferEvents.map((event) => ({
      createdAt: event.created_at,
      eventType: event.event_type,
      transferId: event.transfer_id
    })),
    locations: context.locations.map((location) => ({
      id: location.id,
      latitude: Number(location.latitude),
      longitude: Number(location.longitude)
    })),
    transfers: safeTransfers.map((transfer) => ({
      assignedDriverId: transfer.assigned_driver_id,
      assignedVehicleId: transfer.assigned_vehicle_id,
      assignmentType: transfer.assignment_type,
      createdAt: transfer.created_at,
      destinationLocationId: transfer.destination_location_id,
      estimatedPickupAt: transfer.estimated_pickup_at,
      id: transfer.id,
      originLocationId: transfer.origin_location_id,
      priority: transfer.priority,
      requestedPickupAt: transfer.requested_pickup_at,
      status: transfer.status
    })),
    vehicles: context.vehicles.map((vehicle) => ({
      id: vehicle.id,
      label: `${vehicle.plate} · ${vehicle.make} ${vehicle.model}`
    }))
  });

  return {
    ...context,
    driverShiftMetrics,
    metrics,
    transferEvents,
    transfers: safeTransfers
  };
}
