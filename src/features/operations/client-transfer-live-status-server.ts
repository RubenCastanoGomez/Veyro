import "server-only";

import { getServerEnv } from "@/config/env";
import {
  getActiveEventIdFromCookie,
  getEventAccessForUser
} from "@/features/event-context/server";
import {
  defaultAssignmentConfig,
  getRequiredVehicleCapacity,
  type GeoPoint
} from "@/lib/assignment-engine";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { checkRateLimit } from "@/lib/security/rate-limit";
import type { TransferStatus } from "@/types/domain";
import { z } from "zod";

import {
  calculateAssignedDriverEta,
  countNearbyAvailableDrivers,
  getClientTransferState,
  type AssignedDriverEta,
  type NearbyDriverCandidate
} from "./client-transfer-live-status-shared";
import { getConfiguredRouting } from "./routing-provider-server";

export type ClientTransferLiveStatus = {
  driverArrivedAt: string | null;
  driverAssigned: boolean;
  driverEtaMinutes: number | null;
  driverEtaState: AssignedDriverEta["state"];
  driverReady: boolean;
  estimatedDriverArrivalAt: string | null;
  nearbyAvailableDriversCount: number | null;
  observedAt: string;
  pickupLabel: string | null;
  status: TransferStatus;
  transferId: string;
  transferState: ReturnType<typeof getClientTransferState>;
};

export class ClientTransferLiveStatusError extends Error {
  constructor(
    readonly code:
      | "forbidden"
      | "invalid_request"
      | "not_found"
      | "rate_limited"
      | "unauthenticated"
  ) {
    super(code);
    this.name = "ClientTransferLiveStatusError";
  }
}

type CachedEta = {
  expiresAt: number;
  value: AssignedDriverEta;
};

const etaCache = new Map<string, CachedEta>();
const etaCacheTtlMs = 30_000;

function toPoint(
  value: { latitude: number | null; longitude: number | null } | null
): GeoPoint | null {
  if (value?.latitude === null || value?.longitude === null || !value) {
    return null;
  }

  const latitude = Number(value.latitude);
  const longitude = Number(value.longitude);

  return Number.isFinite(latitude) && Number.isFinite(longitude)
    ? { latitude, longitude }
    : null;
}

async function getCachedEta({
  cacheKey,
  driverAssigned,
  driverLocation,
  driverReady,
  pickup
}: {
  cacheKey: string;
  driverAssigned: boolean;
  driverLocation: GeoPoint | null;
  driverReady: boolean;
  pickup: GeoPoint | null;
}) {
  const cached = etaCache.get(cacheKey);

  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  const value = await calculateAssignedDriverEta({
    driverAssigned,
    driverLocation,
    driverReady,
    pickup,
    provider: getConfiguredRouting().provider
  });

  etaCache.set(cacheKey, { expiresAt: Date.now() + etaCacheTtlMs, value });
  return value;
}

export async function getClientTransferLiveStatus(
  transferId: string
): Promise<ClientTransferLiveStatus> {
  if (!z.string().uuid().safeParse(transferId).success) {
    throw new ClientTransferLiveStatusError("invalid_request");
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();

  if (!user) {
    throw new ClientTransferLiveStatusError("unauthenticated");
  }

  const eventId = await getActiveEventIdFromCookie();
  const access = eventId ? await getEventAccessForUser(user.id, eventId) : null;

  if (!eventId || access?.role !== "client") {
    throw new ClientTransferLiveStatusError("forbidden");
  }

  const rateLimit = checkRateLimit({
    key: `client-live-status:${eventId}:${user.id}`,
    limit: 20,
    windowMs: 60_000
  });

  if (rateLimit.limited) {
    throw new ClientTransferLiveStatusError("rate_limited");
  }

  return getClientTransferLiveStatusForActor({
    eventId,
    transferId,
    userId: user.id
  });
}

export async function getClientTransferLiveStatusForActor({
  eventId,
  transferId,
  userId
}: {
  eventId: string;
  transferId: string;
  userId: string;
}): Promise<ClientTransferLiveStatus> {
  if (
    !z.string().uuid().safeParse(eventId).success ||
    !z.string().uuid().safeParse(transferId).success ||
    !z.string().uuid().safeParse(userId).success
  ) {
    throw new ClientTransferLiveStatusError("invalid_request");
  }

  const admin = createSupabaseAdminClient();
  const { data: transfer } = await admin
    .from("transfers")
    .select(
      "id,event_id,client_id,origin_location_id,destination_location_id,passenger_count,luggage_count,requires_capacity_review,assigned_driver_id,status,driver_arrived_at"
    )
    .eq("id", transferId)
    .eq("event_id", eventId)
    .eq("client_id", userId)
    .maybeSingle();

  if (!transfer) {
    throw new ClientTransferLiveStatusError("not_found");
  }

  const [
    locationsResult,
    driversResult,
    membershipsResult,
    activeShiftsResult,
    vehiclesResult,
    currentLocationsResult
  ] = await Promise.all([
    admin
      .from("event_locations")
      .select("id,name,latitude,longitude")
      .eq("event_id", eventId)
      .in("id", [
        transfer.origin_location_id,
        transfer.destination_location_id
      ]),
    admin
      .from("drivers")
      .select(
        "id,user_id,event_id,status,shift_started_at,shift_ends_at,assigned_vehicle_id,active_incident_id"
      )
      .eq("event_id", eventId),
    admin
      .from("event_memberships")
      .select("user_id")
      .eq("event_id", eventId)
      .eq("role", "driver")
      .eq("status", "active"),
    admin
      .from("driver_shifts")
      .select("driver_id,started_at")
      .eq("event_id", eventId)
      .eq("status", "active"),
    admin
      .from("vehicles")
      .select("id,event_id,capacity,status,current_driver_id")
      .eq("event_id", eventId),
    admin
      .from("driver_locations")
      .select("driver_id,event_id,latitude,longitude,recorded_at")
      .eq("event_id", eventId)
  ]);
  const locationById = new Map(
    (locationsResult.data ?? []).map((location) => [location.id, location])
  );
  const pickupRow = locationById.get(transfer.origin_location_id) ?? null;
  const pickup = toPoint(pickupRow);
  const activeDriverUsers = new Set(
    (membershipsResult.data ?? []).map((membership) => membership.user_id)
  );
  const activeShiftByDriverId = new Map(
    (activeShiftsResult.data ?? []).map((shift) => [shift.driver_id, shift])
  );
  const vehicleById = new Map(
    (vehiclesResult.data ?? []).map((vehicle) => [vehicle.id, vehicle])
  );
  const currentLocationByDriver = new Map(
    (currentLocationsResult.data ?? []).map((location) => [
      location.driver_id,
      location
    ])
  );
  const candidates: NearbyDriverCandidate[] = (driversResult.data ?? []).map(
    (driver) => {
      const location = currentLocationByDriver.get(driver.id) ?? null;
      const vehicle = driver.assigned_vehicle_id
        ? (vehicleById.get(driver.assigned_vehicle_id) ?? null)
        : null;
      const point = toPoint(location);
      const activeShift = activeShiftByDriverId.get(driver.id);

      return {
        activeIncidentId: driver.active_incident_id,
        activeMembership: activeDriverUsers.has(driver.user_id),
        driverId: driver.id,
        eventId: driver.event_id,
        location:
          point && location
            ? { ...point, recordedAt: new Date(location.recorded_at) }
            : null,
        shiftEndsAt: null,
        shiftStartedAt: activeShift ? new Date(activeShift.started_at) : null,
        status: driver.status,
        vehicle: vehicle
          ? {
              capacity: vehicle.capacity,
              currentDriverId: vehicle.current_driver_id,
              eventId: vehicle.event_id,
              status: vehicle.status
            }
          : null
      };
    }
  );
  const env = getServerEnv();
  const requiredCapacity = getRequiredVehicleCapacity({
    luggageCount: transfer.luggage_count,
    passengerCount: transfer.passenger_count,
    requiresCapacityReview: transfer.requires_capacity_review
  });
  const aggregateDataAvailable = ![
    driversResult.error,
    membershipsResult.error,
    activeShiftsResult.error,
    vehiclesResult.error,
    currentLocationsResult.error
  ].some(Boolean);
  const nearbyAvailableDriversCount = aggregateDataAvailable
    ? countNearbyAvailableDrivers({
        candidates,
        eventId,
        freshnessMinutes: defaultAssignmentConfig.locationFreshnessMinutes,
        pickup,
        radiusKm: env.CLIENT_NEARBY_DRIVER_RADIUS_KM,
        requiredCapacity
      })
    : null;
  const assignedLocation = transfer.assigned_driver_id
    ? (currentLocationByDriver.get(transfer.assigned_driver_id) ?? null)
    : null;
  const assignedPoint = toPoint(assignedLocation);
  const driverReady = transfer.status === "driver_arrived";
  const etaRelevant = ["assigned", "confirmed", "driver_en_route"].includes(
    transfer.status
  );
  const eta = driverReady
    ? await calculateAssignedDriverEta({
        driverAssigned: true,
        driverLocation: assignedPoint,
        driverReady: true,
        pickup,
        provider: getConfiguredRouting().provider
      })
    : etaRelevant
      ? await getCachedEta({
          cacheKey: [
            transfer.id,
            transfer.assigned_driver_id ?? "none",
            assignedLocation?.recorded_at ?? "none",
            pickup?.latitude ?? "none",
            pickup?.longitude ?? "none"
          ].join(":"),
          driverAssigned: Boolean(transfer.assigned_driver_id),
          driverLocation: assignedPoint,
          driverReady: false,
          pickup
        })
      : transfer.assigned_driver_id
        ? ({
            arrivalAt: null,
            minutes: null,
            state: "not_applicable"
          } satisfies AssignedDriverEta)
        : await calculateAssignedDriverEta({
            driverAssigned: false,
            driverLocation: null,
            driverReady: false,
            pickup,
            provider: getConfiguredRouting().provider
          });

  return {
    driverArrivedAt: transfer.driver_arrived_at,
    driverAssigned: Boolean(transfer.assigned_driver_id),
    driverEtaMinutes: eta.minutes,
    driverEtaState: eta.state,
    driverReady,
    estimatedDriverArrivalAt: eta.arrivalAt,
    nearbyAvailableDriversCount,
    observedAt: new Date().toISOString(),
    pickupLabel: pickupRow?.name ?? null,
    status: transfer.status,
    transferId: transfer.id,
    transferState: getClientTransferState(transfer.status)
  };
}
