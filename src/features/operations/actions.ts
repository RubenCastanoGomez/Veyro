"use server";

import { randomUUID } from "node:crypto";

import { revalidatePath } from "next/cache";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createDriverInvitationAction } from "@/features/invitations/actions";
import {
  getActiveEventIdFromCookie,
  getEventAccessForUser
} from "@/features/event-context/server";
import {
  assignDriverStandbySchema,
  assignDriverVehicleSchema,
  autoAssignTransferSchema,
  cancelTransferSchema,
  createEventSchema,
  createIncidentSchema,
  createLocationSchema,
  createTransferSchema,
  createVehicleSchema,
  driverLocationSchema,
  driverStandbySelectionSchema,
  driverShiftSchema,
  driverTransferStatusSchema,
  manualTransferAssignmentSchema,
  updateIncidentStatusSchema,
  updateLocationSchema
} from "@/lib/validation/operations";
import {
  getRequiredVehicleCapacity,
  selectBestAssignment
} from "@/lib/assignment-engine";
import { getServerDictionary } from "@/i18n/server";
import { translate } from "@/i18n/dictionaries";
import type {
  AssignmentDriver,
  AssignmentLocation,
  AssignmentTransfer,
  AssignmentVehicle,
  PlannedTransfer
} from "@/lib/assignment-engine";

import type { ActionResult } from "./types";
import { requiresTransferCapacityReview } from "./capacity";

const activeDriverTransferStatuses = [
  "assigned",
  "confirmed",
  "driver_en_route",
  "driver_arrived",
  "passenger_on_board",
  "in_progress"
] as const;

function parseError(
  error: unknown,
  t?: (key: string, params?: Record<string, string | number>) => string
): string {
  if (error && typeof error === "object" && "message" in error) {
    return String(error.message);
  }

  return t ? t("system.operationFailed") : "Operation could not be completed.";
}

async function getActionTranslator() {
  const { dictionary } = await getServerDictionary();

  return (key: string, params?: Record<string, string | number>) =>
    translate(dictionary, key, params);
}

function getValidationMessage(
  message: string | undefined,
  t: (key: string, params?: Record<string, string | number>) => string,
  fallbackKey: string
) {
  if (!message) {
    return t(fallbackKey);
  }

  return message.startsWith("validation.") ? t(message) : message;
}

function getAssignmentFailureReasonLabel(
  reason: string,
  t: (key: string, params?: Record<string, string | number>) => string
) {
  const key = reason.toLowerCase().replaceAll(" ", "_");

  return t(`assignmentReasons.${key}`);
}

async function getSignedInUserId() {
  const t = await getActionTranslator();
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error
  } = await supabase.auth.getUser();

  if (error || !user) {
    return { error: t("actions.signInRequired"), supabase, userId: null };
  }

  return { error: null, supabase, userId: user.id };
}

async function getAuthorizedDriver(driverId: string) {
  const t = await getActionTranslator();
  const auth = await getSignedInUserId();

  if (auth.error || !auth.userId) {
    return { driver: null, error: auth.error, supabase: auth.supabase };
  }

  const { data: driver, error } = await auth.supabase
    .from("drivers")
    .select("*")
    .eq("id", driverId)
    .eq("user_id", auth.userId)
    .maybeSingle();

  if (error) {
    return {
      driver: null,
      error: parseError(error, t),
      supabase: auth.supabase
    };
  }

  if (!driver) {
    return {
      driver: null,
      error: t("actions.shiftPermission"),
      supabase: auth.supabase
    };
  }

  return { driver, error: null, supabase: auth.supabase };
}

async function ensureCoordinatorForEvent(eventId: string): Promise<boolean> {
  const auth = await getSignedInUserId();

  if (auth.error || !auth.userId) {
    return false;
  }

  const activeEventId = await getActiveEventIdFromCookie();

  if (activeEventId !== eventId) {
    return false;
  }

  const access = await getEventAccessForUser(auth.userId, eventId);

  return access?.role === "coordinator";
}

async function revalidateCoordinator() {
  revalidatePath("/coordinator/alerts");
  revalidatePath("/coordinator/dashboard");
  revalidatePath("/coordinator/locations");
  revalidatePath("/coordinator/vehicles");
  revalidatePath("/coordinator/drivers");
  revalidatePath("/coordinator/incidents");
  revalidatePath("/coordinator/live-map");
  revalidatePath("/coordinator/metrics");
  revalidatePath("/coordinator/transfers");
}

async function revalidateClientTransfers() {
  revalidatePath("/client/dashboard");
  revalidatePath("/client/transfers/new");
  revalidatePath("/client/history");
  revalidatePath("/client/active");
}

type LocationDuplicateCandidate = {
  address: string;
  id: string;
  latitude: number;
  longitude: number;
  name: string;
  place_id: string | null;
};

function normalizeDuplicateText(value: string | null | undefined) {
  return (value ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function distanceMeters(
  first: { latitude: number; longitude: number },
  second: { latitude: number; longitude: number }
) {
  const radius = 6371000;
  const toRadians = (value: number) => (value * Math.PI) / 180;
  const latitudeDelta = toRadians(second.latitude - first.latitude);
  const longitudeDelta = toRadians(second.longitude - first.longitude);
  const firstLatitude = toRadians(first.latitude);
  const secondLatitude = toRadians(second.latitude);
  const haversine =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(firstLatitude) *
      Math.cos(secondLatitude) *
      Math.sin(longitudeDelta / 2) ** 2;

  return (
    2 * radius * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine))
  );
}

async function findSimilarLocation({
  eventId,
  excludeLocationId,
  latitude,
  longitude,
  name,
  placeId,
  supabase,
  t,
  address
}: {
  address: string;
  eventId: string;
  excludeLocationId?: string;
  latitude: number;
  longitude: number;
  name: string;
  placeId: string | null;
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>;
  t: (key: string, params?: Record<string, string | number>) => string;
}) {
  const { data, error } = await supabase
    .from("event_locations")
    .select("id,name,address,latitude,longitude,place_id")
    .eq("event_id", eventId);

  if (error) {
    return { error: parseError(error, t), location: null };
  }

  const normalizedName = normalizeDuplicateText(name);
  const normalizedAddress = normalizeDuplicateText(address);

  for (const location of (data ?? []) as LocationDuplicateCandidate[]) {
    if (location.id === excludeLocationId) {
      continue;
    }

    const samePlace =
      placeId && location.place_id && location.place_id === placeId;
    const sameText =
      normalizedName === normalizeDuplicateText(location.name) &&
      normalizedAddress === normalizeDuplicateText(location.address);
    const veryClose =
      distanceMeters(
        { latitude, longitude },
        {
          latitude: Number(location.latitude),
          longitude: Number(location.longitude)
        }
      ) <= 35;

    if (samePlace || sameText || veryClose) {
      return { error: null, location };
    }
  }

  return { error: null, location: null };
}

export async function createEventAction(input: unknown): Promise<ActionResult> {
  const t = await getActionTranslator();
  const parsed = createEventSchema.safeParse(input);

  if (!parsed.success) {
    return {
      message: getValidationMessage(
        parsed.error.issues[0]?.message,
        t,
        "actions.reviewEvent"
      ),
      status: "error"
    };
  }

  const { error: authError } = await getSignedInUserId();

  if (authError) {
    return {
      message: authError,
      status: "error"
    };
  }

  return {
    message: t("actions.eventCreationRestricted"),
    status: "error"
  };
}

export async function createLocationAction(
  input: unknown
): Promise<ActionResult> {
  const t = await getActionTranslator();
  const parsed = createLocationSchema.safeParse(input);

  if (!parsed.success) {
    return {
      message: getValidationMessage(
        parsed.error.issues[0]?.message,
        t,
        "actions.reviewLocation"
      ),
      status: "error"
    };
  }

  if (!(await ensureCoordinatorForEvent(parsed.data.eventId))) {
    return {
      message: t("actions.coordinatorPermission"),
      status: "error"
    };
  }

  const supabase = await createSupabaseServerClient();
  const formattedAddress = parsed.data.formattedAddress;
  const duplicate = await findSimilarLocation({
    address: formattedAddress,
    eventId: parsed.data.eventId,
    latitude: parsed.data.latitude,
    longitude: parsed.data.longitude,
    name: parsed.data.name,
    placeId: parsed.data.placeId,
    supabase,
    t
  });

  if (duplicate.error) {
    return {
      message: duplicate.error,
      status: "error"
    };
  }

  if (duplicate.location && !parsed.data.allowDuplicate) {
    return {
      detail: duplicate.location.name,
      message: t("actions.similarLocationExists"),
      status: "error"
    };
  }

  const { error } = await supabase.from("event_locations").insert({
    city: parsed.data.city,
    country: parsed.data.country,
    country_code: parsed.data.countryCode,
    event_id: parsed.data.eventId,
    formatted_address: formattedAddress,
    geocoding_provider: parsed.data.geocodingProvider,
    name: parsed.data.name,
    address: formattedAddress,
    latitude: parsed.data.latitude,
    longitude: parsed.data.longitude,
    marker_adjusted: parsed.data.markerAdjusted,
    place_id: parsed.data.placeId,
    postal_code: parsed.data.postalCode,
    region: parsed.data.region,
    type: parsed.data.type,
    instructions: parsed.data.instructions,
    is_active: parsed.data.isActive
  });

  if (error) {
    return {
      message: parseError(error, t),
      status: "error"
    };
  }

  await revalidateCoordinator();

  return {
    message: t("actions.locationCreated"),
    status: "success"
  };
}

export async function updateLocationAction(
  input: unknown
): Promise<ActionResult> {
  const t = await getActionTranslator();
  const parsed = updateLocationSchema.safeParse(input);

  if (!parsed.success) {
    return {
      message: getValidationMessage(
        parsed.error.issues[0]?.message,
        t,
        "actions.reviewLocation"
      ),
      status: "error"
    };
  }

  if (!(await ensureCoordinatorForEvent(parsed.data.eventId))) {
    return {
      message: t("actions.coordinatorPermission"),
      status: "error"
    };
  }

  const supabase = await createSupabaseServerClient();
  const formattedAddress = parsed.data.formattedAddress;
  const duplicate = await findSimilarLocation({
    address: formattedAddress,
    eventId: parsed.data.eventId,
    excludeLocationId: parsed.data.locationId,
    latitude: parsed.data.latitude,
    longitude: parsed.data.longitude,
    name: parsed.data.name,
    placeId: parsed.data.placeId,
    supabase,
    t
  });

  if (duplicate.error) {
    return {
      message: duplicate.error,
      status: "error"
    };
  }

  if (duplicate.location && !parsed.data.allowDuplicate) {
    return {
      detail: duplicate.location.name,
      message: t("actions.similarLocationExists"),
      status: "error"
    };
  }

  const { data: updatedLocation, error } = await supabase
    .from("event_locations")
    .update({
      address: formattedAddress,
      city: parsed.data.city,
      country: parsed.data.country,
      country_code: parsed.data.countryCode,
      formatted_address: formattedAddress,
      geocoding_provider: parsed.data.geocodingProvider,
      instructions: parsed.data.instructions,
      is_active: parsed.data.isActive,
      latitude: parsed.data.latitude,
      longitude: parsed.data.longitude,
      marker_adjusted: parsed.data.markerAdjusted,
      name: parsed.data.name,
      place_id: parsed.data.placeId,
      postal_code: parsed.data.postalCode,
      region: parsed.data.region,
      type: parsed.data.type
    })
    .eq("id", parsed.data.locationId)
    .eq("event_id", parsed.data.eventId)
    .select("id")
    .maybeSingle();

  if (error) {
    return {
      message: parseError(error, t),
      status: "error"
    };
  }

  if (!updatedLocation) {
    return {
      message: t("actions.locationNotFound"),
      status: "error"
    };
  }

  await revalidateCoordinator();
  revalidatePath(`/coordinator/locations/${parsed.data.locationId}`);

  return {
    message: t("actions.locationUpdated"),
    status: "success"
  };
}

export async function createVehicleAction(
  input: unknown
): Promise<ActionResult> {
  const t = await getActionTranslator();
  const parsed = createVehicleSchema.safeParse(input);

  if (!parsed.success) {
    return {
      message: getValidationMessage(
        parsed.error.issues[0]?.message,
        t,
        "actions.reviewVehicle"
      ),
      status: "error"
    };
  }

  if (!(await ensureCoordinatorForEvent(parsed.data.eventId))) {
    return {
      message: t("actions.coordinatorPermission"),
      status: "error"
    };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("vehicles").insert({
    event_id: parsed.data.eventId,
    plate: parsed.data.plate.toUpperCase(),
    make: parsed.data.make,
    model: parsed.data.model,
    capacity: parsed.data.capacity,
    category: parsed.data.category,
    status: parsed.data.status
  });

  if (error) {
    return {
      message: parseError(error, t),
      status: "error"
    };
  }

  await revalidateCoordinator();

  return {
    message: t("actions.vehicleCreated"),
    status: "success"
  };
}

export async function addDriverAction(input: unknown): Promise<ActionResult> {
  return createDriverInvitationAction(input);
}

async function assignVehicleToDriver({
  actorUserId,
  driverId,
  eventId,
  vehicleId
}: {
  actorUserId: string;
  driverId: string;
  eventId: string;
  vehicleId: string | null;
}) {
  const supabase = await createSupabaseServerClient();

  const { data: currentDriver } = await supabase
    .from("drivers")
    .select("assigned_vehicle_id")
    .eq("id", driverId)
    .eq("event_id", eventId)
    .maybeSingle();

  if (
    currentDriver?.assigned_vehicle_id &&
    currentDriver.assigned_vehicle_id !== vehicleId
  ) {
    await supabase
      .from("vehicles")
      .update({ current_driver_id: null, status: "available" })
      .eq("id", currentDriver.assigned_vehicle_id)
      .eq("event_id", eventId);
  }

  if (!vehicleId) {
    await supabase
      .from("drivers")
      .update({ assigned_vehicle_id: null })
      .eq("id", driverId)
      .eq("event_id", eventId);
    return;
  }

  await supabase
    .from("drivers")
    .update({ assigned_vehicle_id: null })
    .eq("assigned_vehicle_id", vehicleId)
    .eq("event_id", eventId);

  await supabase
    .from("drivers")
    .update({ assigned_vehicle_id: vehicleId })
    .eq("id", driverId)
    .eq("event_id", eventId);

  await supabase
    .from("vehicles")
    .update({ current_driver_id: driverId, status: "assigned" })
    .eq("id", vehicleId)
    .eq("event_id", eventId);

  await supabase.from("driver_vehicle_assignments").insert({
    assigned_by: actorUserId,
    driver_id: driverId,
    event_id: eventId,
    vehicle_id: vehicleId
  });
}

export async function assignDriverVehicleAction(
  input: unknown
): Promise<ActionResult> {
  const t = await getActionTranslator();
  const parsed = assignDriverVehicleSchema.safeParse(input);

  if (!parsed.success) {
    return {
      message: getValidationMessage(
        parsed.error.issues[0]?.message,
        t,
        "actions.reviewAssignment"
      ),
      status: "error"
    };
  }

  if (!(await ensureCoordinatorForEvent(parsed.data.eventId))) {
    return {
      message: t("actions.coordinatorPermission"),
      status: "error"
    };
  }

  const { error: authError, userId } = await getSignedInUserId();

  if (authError || !userId) {
    return {
      message: authError ?? t("actions.signInRequired"),
      status: "error"
    };
  }

  await assignVehicleToDriver({
    actorUserId: userId,
    driverId: parsed.data.driverId,
    eventId: parsed.data.eventId,
    vehicleId: parsed.data.vehicleId
  });

  await revalidateCoordinator();

  return {
    message: parsed.data.vehicleId
      ? t("actions.vehicleAssigned")
      : t("actions.vehicleUnassigned"),
    status: "success"
  };
}

export async function assignDriverStandbyAction(
  input: unknown
): Promise<ActionResult> {
  const t = await getActionTranslator();
  const parsed = assignDriverStandbySchema.safeParse(input);

  if (!parsed.success) {
    return {
      message: getValidationMessage(
        parsed.error.issues[0]?.message,
        t,
        "actions.reviewStandbyLocation"
      ),
      status: "error"
    };
  }

  if (!(await ensureCoordinatorForEvent(parsed.data.eventId))) {
    return {
      message: t("actions.coordinatorPermission"),
      status: "error"
    };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("drivers")
    .update({ standby_location_id: parsed.data.standbyLocationId })
    .eq("id", parsed.data.driverId)
    .eq("event_id", parsed.data.eventId);

  if (error) {
    return {
      message: parseError(error, t),
      status: "error"
    };
  }

  await revalidateCoordinator();

  return {
    message: t("actions.standbyUpdated"),
    status: "success"
  };
}

export async function startShiftAction(input: unknown): Promise<ActionResult> {
  const t = await getActionTranslator();
  const parsed = driverShiftSchema.safeParse(input);

  if (!parsed.success) {
    return {
      message: t("actions.driverNotIdentified"),
      status: "error"
    };
  }

  const {
    driver,
    error: authError,
    supabase
  } = await getAuthorizedDriver(parsed.data.driverId);

  if (authError || !driver) {
    return {
      message: authError ?? t("actions.shiftPermission"),
      status: "error"
    };
  }

  const { error } = await supabase
    .from("drivers")
    .update({
      shift_started_at: new Date().toISOString(),
      shift_ends_at: null,
      status: "available"
    })
    .eq("id", driver.id)
    .eq("user_id", driver.user_id);

  if (error) {
    return {
      message: parseError(error, t),
      status: "error"
    };
  }

  revalidatePath("/driver/dashboard");
  revalidatePath("/coordinator/drivers");
  revalidatePath("/coordinator/live-map");
  revalidatePath("/coordinator/operations");

  return {
    message: t("actions.shiftStarted"),
    status: "success"
  };
}

export async function standbyShiftAction(
  input: unknown
): Promise<ActionResult> {
  const t = await getActionTranslator();
  const parsed = driverShiftSchema.safeParse(input);

  if (!parsed.success) {
    return {
      message: t("actions.driverNotIdentified"),
      status: "error"
    };
  }

  const {
    driver,
    error: authError,
    supabase
  } = await getAuthorizedDriver(parsed.data.driverId);

  if (authError || !driver) {
    return {
      message: authError ?? t("actions.shiftPermission"),
      status: "error"
    };
  }

  if (!driver.shift_started_at || driver.shift_ends_at) {
    return {
      message: t("actions.startShiftBeforeStandby"),
      status: "error"
    };
  }

  const { error } = await supabase
    .from("drivers")
    .update({ status: "standby" })
    .eq("id", driver.id)
    .eq("user_id", driver.user_id);

  if (error) {
    return {
      message: parseError(error, t),
      status: "error"
    };
  }

  revalidatePath("/driver/dashboard");
  revalidatePath("/coordinator/drivers");
  revalidatePath("/coordinator/live-map");
  revalidatePath("/coordinator/operations");

  return {
    message: t("actions.driverStandby"),
    status: "success"
  };
}

export async function selectDriverStandbyAction(
  input: unknown
): Promise<ActionResult> {
  const t = await getActionTranslator();
  const parsed = driverStandbySelectionSchema.safeParse(input);

  if (!parsed.success) {
    return {
      message: getValidationMessage(
        parsed.error.issues[0]?.message,
        t,
        "actions.selectValidStandby"
      ),
      status: "error"
    };
  }

  const {
    driver,
    error: authError,
    supabase
  } = await getAuthorizedDriver(parsed.data.driverId);

  if (authError || !driver) {
    return {
      message: authError ?? t("actions.shiftPermission"),
      status: "error"
    };
  }

  if (!driver.shift_started_at || driver.shift_ends_at) {
    return {
      message: t("actions.startShiftBeforeChooseStandby"),
      status: "error"
    };
  }

  const { data: location, error: locationError } = await supabase
    .from("event_locations")
    .select("id,event_id,type,is_active")
    .eq("id", parsed.data.standbyLocationId)
    .eq("event_id", driver.event_id)
    .maybeSingle();

  if (locationError) {
    return {
      message: parseError(locationError, t),
      status: "error"
    };
  }

  if (
    !location ||
    !location.is_active ||
    !["hotel", "airport", "venue", "standby"].includes(location.type)
  ) {
    return {
      message: t("actions.invalidStandbyLocation"),
      status: "error"
    };
  }

  const { error } = await supabase
    .from("drivers")
    .update({
      standby_location_id: location.id,
      standby_mode: parsed.data.standbyMode,
      status: "standby"
    })
    .eq("id", driver.id)
    .eq("user_id", driver.user_id);

  if (error) {
    return {
      message: parseError(error, t),
      status: "error"
    };
  }

  revalidatePath("/driver/dashboard");
  revalidatePath("/coordinator/drivers");
  revalidatePath(`/coordinator/drivers/${driver.id}`);
  revalidatePath("/coordinator/live-map");
  revalidatePath("/coordinator/operations");

  return {
    message: t("actions.standbyUpdated"),
    status: "success"
  };
}

export async function endShiftAction(input: unknown): Promise<ActionResult> {
  const t = await getActionTranslator();
  const parsed = driverShiftSchema.safeParse(input);

  if (!parsed.success) {
    return {
      message: t("actions.driverNotIdentified"),
      status: "error"
    };
  }

  const {
    driver,
    error: authError,
    supabase
  } = await getAuthorizedDriver(parsed.data.driverId);

  if (authError || !driver) {
    return {
      message: authError ?? t("actions.shiftPermission"),
      status: "error"
    };
  }

  const { data: activeTransfers, error: activeTransferError } = await supabase
    .from("transfers")
    .select("id")
    .eq("assigned_driver_id", driver.id)
    .in("status", [...activeDriverTransferStatuses])
    .limit(1);

  if (activeTransferError) {
    return {
      message: parseError(activeTransferError, t),
      status: "error"
    };
  }

  if ((activeTransfers ?? []).length > 0) {
    return {
      message: t("actions.endShiftBlocked"),
      status: "error"
    };
  }

  const { error } = await supabase
    .from("drivers")
    .update({
      shift_ends_at: new Date().toISOString(),
      standby_location_id: null,
      standby_mode: "general_availability",
      status: "off_shift"
    })
    .eq("id", driver.id)
    .eq("user_id", driver.user_id);

  if (error) {
    return {
      message: parseError(error, t),
      status: "error"
    };
  }

  revalidatePath("/driver/dashboard");
  revalidatePath("/coordinator/drivers");
  revalidatePath(`/coordinator/drivers/${driver.id}`);
  revalidatePath("/coordinator/live-map");
  revalidatePath("/coordinator/operations");

  return {
    message: t("actions.shiftEnded"),
    status: "success"
  };
}

export async function updateDriverLocationAction(
  input: unknown
): Promise<ActionResult> {
  const t = await getActionTranslator();
  const parsed = driverLocationSchema.safeParse(input);

  if (!parsed.success) {
    return {
      message: getValidationMessage(
        parsed.error.issues[0]?.message,
        t,
        "actions.reviewLocation"
      ),
      status: "error"
    };
  }

  const { error: authError, supabase, userId } = await getSignedInUserId();

  if (authError || !userId) {
    return {
      message: authError ?? t("actions.signInRequired"),
      status: "error"
    };
  }

  const activeEventId = await getActiveEventIdFromCookie();

  if (!activeEventId || activeEventId !== parsed.data.eventId) {
    return {
      message: t("actions.updateDriverLocationDenied"),
      status: "error"
    };
  }

  const eventAccess = await getEventAccessForUser(userId, activeEventId);

  if (!eventAccess || eventAccess.role !== "driver") {
    return {
      message: t("actions.updateDriverLocationDenied"),
      status: "error"
    };
  }

  const { data: driver, error: driverError } = await supabase
    .from("drivers")
    .select("id, event_id")
    .eq("event_id", activeEventId)
    .eq("user_id", userId)
    .maybeSingle();

  if (driverError || !driver || driver.id !== parsed.data.driverId) {
    return {
      message: t("actions.updateDriverLocationDenied"),
      status: "error"
    };
  }

  const now = new Date().toISOString();
  const { error } = await supabase.from("driver_locations").upsert(
    {
      accuracy_meters: parsed.data.accuracyMeters ?? null,
      driver_id: driver.id,
      event_id: activeEventId,
      latitude: parsed.data.latitude,
      longitude: parsed.data.longitude,
      recorded_at: parsed.data.recordedAt ?? now,
      updated_at: now
    },
    {
      onConflict: "event_id,driver_id"
    }
  );

  if (error) {
    return {
      message: t("actions.reviewLocation"),
      status: "error"
    };
  }

  revalidatePath("/driver/dashboard");
  revalidatePath("/coordinator/drivers");
  revalidatePath("/coordinator/live-map");
  revalidatePath("/coordinator/transfers");

  return {
    message: t("actions.locationUpdated"),
    status: "success"
  };
}

export async function createIncidentAction(
  input: unknown
): Promise<ActionResult> {
  const t = await getActionTranslator();
  const parsed = createIncidentSchema.safeParse(input);

  if (!parsed.success) {
    return {
      message: getValidationMessage(
        parsed.error.issues[0]?.message,
        t,
        "actions.reviewIncident"
      ),
      status: "error"
    };
  }

  const { error: authError, supabase, userId } = await getSignedInUserId();

  if (authError || !userId) {
    return {
      message: authError ?? t("actions.signInRequired"),
      status: "error"
    };
  }

  const { data: driver } = await supabase
    .from("drivers")
    .select("id, event_id, user_id")
    .eq("id", parsed.data.driverId)
    .eq("event_id", parsed.data.eventId)
    .eq("user_id", userId)
    .maybeSingle();

  if (!driver) {
    return {
      message: t("actions.reportIncidentDenied"),
      status: "error"
    };
  }

  if (parsed.data.transferId) {
    const { data: transfer } = await supabase
      .from("transfers")
      .select("id, assigned_driver_id, event_id")
      .eq("id", parsed.data.transferId)
      .eq("event_id", parsed.data.eventId)
      .maybeSingle();

    if (!transfer || transfer.assigned_driver_id !== parsed.data.driverId) {
      return {
        message: t("actions.incidentTransferDenied"),
        status: "error"
      };
    }
  }

  const { data: incident, error: incidentError } = await supabase
    .from("incidents")
    .insert({
      description: parsed.data.description,
      driver_id: parsed.data.driverId,
      event_id: parsed.data.eventId,
      status: "open",
      transfer_id: parsed.data.transferId,
      type: parsed.data.type
    })
    .select("id")
    .single();

  if (incidentError || !incident) {
    return {
      message: parseError(incidentError, t),
      status: "error"
    };
  }

  await supabase
    .from("drivers")
    .update({
      active_incident_id: incident.id,
      status: "incident"
    })
    .eq("id", parsed.data.driverId)
    .eq("event_id", parsed.data.eventId)
    .eq("user_id", userId);

  if (parsed.data.transferId) {
    await supabase.from("transfer_events").insert({
      actor_user_id: userId,
      event_type: "coordinator_intervention",
      metadata: {
        incident_id: incident.id,
        source: "driver_report",
        type: parsed.data.type
      },
      transfer_id: parsed.data.transferId
    });
  }

  revalidatePath("/driver/dashboard");
  await revalidateCoordinator();
  if (parsed.data.transferId) {
    revalidatePath(`/coordinator/transfers/${parsed.data.transferId}`);
    revalidatePath(`/client/transfers/${parsed.data.transferId}`);
  }

  return {
    id: incident.id,
    message: t("actions.incidentSent"),
    status: "success"
  };
}

function getDriverStatusAfterIncident(
  transferStatus: string | null | undefined
) {
  if (transferStatus === "driver_en_route") {
    return "en_route_to_pickup";
  }

  if (transferStatus === "driver_arrived") {
    return "waiting";
  }

  if (
    transferStatus === "passenger_on_board" ||
    transferStatus === "in_progress"
  ) {
    return "transporting";
  }

  if (transferStatus === "assigned" || transferStatus === "confirmed") {
    return "reserved";
  }

  return "available";
}

export async function updateIncidentStatusAction(
  input: unknown
): Promise<ActionResult> {
  const t = await getActionTranslator();
  const parsed = updateIncidentStatusSchema.safeParse(input);

  if (!parsed.success) {
    return {
      message: getValidationMessage(
        parsed.error.issues[0]?.message,
        t,
        "actions.reviewIncident"
      ),
      status: "error"
    };
  }

  if (!(await ensureCoordinatorForEvent(parsed.data.eventId))) {
    return {
      message: t("actions.coordinatorPermission"),
      status: "error"
    };
  }

  const { error: authError, supabase, userId } = await getSignedInUserId();

  if (authError || !userId) {
    return {
      message: authError ?? t("actions.signInRequired"),
      status: "error"
    };
  }

  const { data: incident } = await supabase
    .from("incidents")
    .select("id, driver_id, event_id, transfer_id")
    .eq("id", parsed.data.incidentId)
    .eq("event_id", parsed.data.eventId)
    .maybeSingle();

  if (!incident) {
    return {
      message: t("actions.incidentNotFound"),
      status: "error"
    };
  }

  const isClosed = ["resolved", "dismissed"].includes(parsed.data.status);
  const { error } = await supabase
    .from("incidents")
    .update({
      resolved_at: isClosed ? new Date().toISOString() : null,
      resolved_by: isClosed ? userId : null,
      status: parsed.data.status
    })
    .eq("id", incident.id)
    .eq("event_id", parsed.data.eventId);

  if (error) {
    return {
      message: parseError(error, t),
      status: "error"
    };
  }

  if (isClosed && incident.driver_id) {
    const { data: activeTransfer } = await supabase
      .from("transfers")
      .select("status")
      .eq("event_id", parsed.data.eventId)
      .eq("assigned_driver_id", incident.driver_id)
      .in("status", [
        "assigned",
        "confirmed",
        "driver_en_route",
        "driver_arrived",
        "passenger_on_board",
        "in_progress"
      ])
      .order("requested_pickup_at", { ascending: true })
      .limit(1)
      .maybeSingle();

    await supabase
      .from("drivers")
      .update({
        active_incident_id: null,
        status: getDriverStatusAfterIncident(activeTransfer?.status)
      })
      .eq("id", incident.driver_id)
      .eq("event_id", parsed.data.eventId)
      .eq("active_incident_id", incident.id);
  }

  if (incident.transfer_id) {
    await supabase.from("transfer_events").insert({
      actor_user_id: userId,
      event_type: "coordinator_intervention",
      metadata: {
        incident_id: incident.id,
        status: parsed.data.status
      },
      transfer_id: incident.transfer_id
    });
  }

  await revalidateCoordinator();
  revalidatePath("/driver/dashboard");
  if (incident.transfer_id) {
    revalidatePath(`/coordinator/transfers/${incident.transfer_id}`);
    revalidatePath(`/client/transfers/${incident.transfer_id}`);
  }

  return {
    message: t("actions.incidentUpdated"),
    status: "success"
  };
}

export async function createTransferAction(
  input: unknown
): Promise<ActionResult> {
  const t = await getActionTranslator();
  const parsed = createTransferSchema.safeParse(input);

  if (!parsed.success) {
    return {
      message: getValidationMessage(
        parsed.error.issues[0]?.message,
        t,
        "actions.reviewTransfer"
      ),
      status: "error"
    };
  }

  const { error: authError, supabase, userId } = await getSignedInUserId();

  if (authError || !userId) {
    return {
      message: authError ?? t("actions.signInRequired"),
      status: "error"
    };
  }

  const activeEventId = await getActiveEventIdFromCookie();
  const eventAccess = await getEventAccessForUser(userId, parsed.data.eventId);

  if (activeEventId !== parsed.data.eventId || eventAccess?.role !== "client") {
    return {
      message: t("actions.eventContextRequired"),
      status: "error"
    };
  }

  const requestedPickupAt =
    parsed.data.pickupMode === "now"
      ? new Date().toISOString()
      : parsed.data.requestedPickupAt;

  if (!requestedPickupAt) {
    return {
      message: t("actions.selectTransferDate"),
      status: "error"
    };
  }

  const transferId = randomUUID();
  const requiresCapacityReview = requiresTransferCapacityReview({
    fitsStandardVehicle: parsed.data.fitsStandardVehicle,
    luggageCount: parsed.data.luggageCount,
    passengerCount: parsed.data.passengerCount
  });
  const { error: transferError } = await supabase.from("transfers").insert({
    id: transferId,
    airline: parsed.data.airline,
    client_id: userId,
    destination_location_id: parsed.data.destinationLocationId,
    event_id: parsed.data.eventId,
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

  if (transferError) {
    return {
      message: parseError(transferError, t),
      status: "error"
    };
  }

  await supabase.from("transfer_events").insert({
    actor_user_id: userId,
    event_type: "transfer_created",
    metadata: {
      flightRelated: parsed.data.isFlightRelated,
      luggageCount: parsed.data.luggageCount,
      pickupMode: parsed.data.pickupMode,
      priority: parsed.data.priority,
      requiresCapacityReview
    },
    transfer_id: transferId
  });

  await revalidateClientTransfers();
  await revalidateCoordinator();

  return {
    id: transferId,
    message: t("actions.transferRequested"),
    status: "success"
  };
}

export async function cancelTransferAction(
  input: unknown
): Promise<ActionResult> {
  const t = await getActionTranslator();
  const parsed = cancelTransferSchema.safeParse(input);

  if (!parsed.success) {
    return {
      message: t("actions.transferNotIdentified"),
      status: "error"
    };
  }

  const { error: authError, supabase, userId } = await getSignedInUserId();

  if (authError || !userId) {
    return {
      message: authError ?? t("actions.signInRequired"),
      status: "error"
    };
  }

  const { data: transfer, error: transferReadError } = await supabase
    .from("transfers")
    .select("id, status")
    .eq("id", parsed.data.transferId)
    .maybeSingle();

  if (transferReadError || !transfer) {
    return {
      message: t("actions.transferNotFound"),
      status: "error"
    };
  }

  if (
    !["requested", "assigning", "assigned", "confirmed"].includes(
      transfer.status
    )
  ) {
    return {
      message: t("actions.transferCannotCancel"),
      status: "error"
    };
  }

  const { error } = await supabase
    .from("transfers")
    .update({ status: "cancelled" })
    .eq("id", parsed.data.transferId);

  if (error) {
    return {
      message: parseError(error, t),
      status: "error"
    };
  }

  await supabase.from("transfer_events").insert({
    actor_user_id: userId,
    event_type: "transfer_cancelled",
    metadata: {},
    transfer_id: parsed.data.transferId
  });

  await revalidateClientTransfers();
  await revalidateCoordinator();
  revalidatePath(`/client/transfers/${parsed.data.transferId}`);

  return {
    message: t("actions.transferCancelled"),
    status: "success"
  };
}

export async function manualAssignTransferAction(
  input: unknown
): Promise<ActionResult> {
  const t = await getActionTranslator();
  const parsed = manualTransferAssignmentSchema.safeParse(input);

  if (!parsed.success) {
    return {
      message: getValidationMessage(
        parsed.error.issues[0]?.message,
        t,
        "actions.reviewAssignment"
      ),
      status: "error"
    };
  }

  if (!(await ensureCoordinatorForEvent(parsed.data.eventId))) {
    return {
      message: t("actions.coordinatorPermission"),
      status: "error"
    };
  }

  const { error: authError, supabase, userId } = await getSignedInUserId();

  if (authError || !userId) {
    return {
      message: authError ?? t("actions.signInRequired"),
      status: "error"
    };
  }

  const [transferResult, driverResult, vehicleResult] = await Promise.all([
    supabase
      .from("transfers")
      .select(
        "id, fits_standard_vehicle, luggage_count, passenger_count, requires_capacity_review, status"
      )
      .eq("id", parsed.data.transferId)
      .eq("event_id", parsed.data.eventId)
      .maybeSingle(),
    supabase
      .from("drivers")
      .select("id, status")
      .eq("id", parsed.data.driverId)
      .eq("event_id", parsed.data.eventId)
      .maybeSingle(),
    supabase
      .from("vehicles")
      .select("id, capacity, status")
      .eq("id", parsed.data.vehicleId)
      .eq("event_id", parsed.data.eventId)
      .maybeSingle()
  ]);

  if (!transferResult.data) {
    return { message: t("actions.transferNotFound"), status: "error" };
  }

  if (!driverResult.data) {
    return { message: t("actions.driverNotFound"), status: "error" };
  }

  if (!vehicleResult.data) {
    return { message: t("actions.vehicleNotFound"), status: "error" };
  }

  const requiredCapacity = getRequiredVehicleCapacity({
    luggageCount: transferResult.data.luggage_count,
    passengerCount: transferResult.data.passenger_count,
    requiresCapacityReview: transferResult.data.requires_capacity_review
  });

  if (vehicleResult.data.capacity < requiredCapacity) {
    return {
      message:
        transferResult.data.requires_capacity_review ||
        transferResult.data.fits_standard_vehicle !== "yes"
          ? t("actions.capacityReviewNeeded")
          : t("actions.vehicleInsufficientCapacity"),
      status: "error"
    };
  }

  if (
    ["completed", "cancelled", "no_show"].includes(transferResult.data.status)
  ) {
    return {
      message: t("actions.transferCannotAssign"),
      status: "error"
    };
  }

  const { error: transferError } = await supabase
    .from("transfers")
    .update({
      assigned_driver_id: parsed.data.driverId,
      assigned_vehicle_id: parsed.data.vehicleId,
      assignment_type: "manual",
      reassignment_reason:
        transferResult.data.status === "requested"
          ? null
          : "manual coordinator reassignment",
      status: "assigned"
    })
    .eq("id", parsed.data.transferId)
    .eq("event_id", parsed.data.eventId);

  if (transferError) {
    return {
      message: parseError(transferError, t),
      status: "error"
    };
  }

  await Promise.all([
    supabase
      .from("drivers")
      .update({
        assigned_vehicle_id: parsed.data.vehicleId,
        status: "reserved"
      })
      .eq("id", parsed.data.driverId)
      .eq("event_id", parsed.data.eventId),
    supabase
      .from("vehicles")
      .update({
        current_driver_id: parsed.data.driverId,
        status: "assigned"
      })
      .eq("id", parsed.data.vehicleId)
      .eq("event_id", parsed.data.eventId),
    supabase.from("transfer_assignment_attempts").insert({
      candidate_driver_id: parsed.data.driverId,
      candidate_vehicle_id: parsed.data.vehicleId,
      metadata: { source: "manual" },
      score: null,
      status: "confirmed",
      transfer_id: parsed.data.transferId
    }),
    supabase.from("transfer_events").insert({
      actor_user_id: userId,
      event_type: "driver_assigned",
      metadata: {
        assignment_type: "manual",
        driver_id: parsed.data.driverId,
        vehicle_id: parsed.data.vehicleId
      },
      transfer_id: parsed.data.transferId
    }),
    supabase.from("transfer_events").insert({
      actor_user_id: userId,
      event_type: "vehicle_assigned",
      metadata: {
        assignment_type: "manual",
        driver_id: parsed.data.driverId,
        vehicle_id: parsed.data.vehicleId
      },
      transfer_id: parsed.data.transferId
    })
  ]);

  await revalidateCoordinator();
  revalidatePath(`/coordinator/transfers/${parsed.data.transferId}`);
  revalidatePath(`/client/transfers/${parsed.data.transferId}`);
  revalidatePath("/driver/dashboard");

  return {
    message: t("actions.transferManuallyAssigned"),
    status: "success"
  };
}

function toDate(value: string | null): Date | null {
  return value ? new Date(value) : null;
}

export async function autoAssignTransferAction(
  input: unknown
): Promise<ActionResult> {
  const t = await getActionTranslator();
  const parsed = autoAssignTransferSchema.safeParse(input);

  if (!parsed.success) {
    return {
      message: t("actions.transferNotIdentified"),
      status: "error"
    };
  }

  if (!(await ensureCoordinatorForEvent(parsed.data.eventId))) {
    return {
      message: t("actions.coordinatorPermission"),
      status: "error"
    };
  }

  const { error: authError, supabase, userId } = await getSignedInUserId();

  if (authError || !userId) {
    return {
      message: authError ?? t("actions.signInRequired"),
      status: "error"
    };
  }

  const [
    transferResult,
    locationsResult,
    driversResult,
    vehiclesResult,
    plannedResult
  ] = await Promise.all([
    supabase
      .from("transfers")
      .select("*")
      .eq("id", parsed.data.transferId)
      .eq("event_id", parsed.data.eventId)
      .maybeSingle(),
    supabase
      .from("event_locations")
      .select("*")
      .eq("event_id", parsed.data.eventId),
    supabase.from("drivers").select("*").eq("event_id", parsed.data.eventId),
    supabase.from("vehicles").select("*").eq("event_id", parsed.data.eventId),
    supabase
      .from("transfers")
      .select("*")
      .eq("event_id", parsed.data.eventId)
      .in("status", [
        "assigned",
        "confirmed",
        "driver_en_route",
        "driver_arrived",
        "passenger_on_board",
        "in_progress"
      ])
  ]);

  const transferRow = transferResult.data;

  if (!transferRow) {
    return {
      message: t("actions.transferNotFound"),
      status: "error"
    };
  }

  if (
    !["requested", "needs_attention", "assigning"].includes(transferRow.status)
  ) {
    return {
      message: t("actions.transferNotPendingAssignment"),
      status: "error"
    };
  }

  const locationById = new Map(
    (locationsResult.data ?? []).map((location) => [
      location.id,
      {
        id: location.id,
        latitude: Number(location.latitude),
        longitude: Number(location.longitude),
        name: location.name
      } satisfies AssignmentLocation
    ])
  );
  const origin = locationById.get(transferRow.origin_location_id);
  const destination = locationById.get(transferRow.destination_location_id);

  if (!origin || !destination) {
    return {
      message: t("actions.transferInvalidLocations"),
      status: "error"
    };
  }

  const assignmentTransfer: AssignmentTransfer = {
    destination,
    fitsStandardVehicle: transferRow.fits_standard_vehicle,
    id: transferRow.id,
    isFlightRelated: transferRow.is_flight_related,
    luggageCount: transferRow.luggage_count,
    origin,
    passengerCount: transferRow.passenger_count,
    priority: transferRow.priority,
    requiresCapacityReview: transferRow.requires_capacity_review,
    requestedPickupAt: new Date(transferRow.requested_pickup_at)
  };
  const vehicles: AssignmentVehicle[] = (vehiclesResult.data ?? []).map(
    (vehicle) => ({
      capacity: vehicle.capacity,
      category: vehicle.category,
      id: vehicle.id,
      status: vehicle.status
    })
  );
  const drivers: AssignmentDriver[] = (driversResult.data ?? []).map(
    (driver) => ({
      activeIncidentId: driver.active_incident_id,
      assignedVehicleId: driver.assigned_vehicle_id,
      id: driver.id,
      lastLocation:
        driver.last_known_latitude !== null &&
        driver.last_known_longitude !== null
          ? {
              latitude: Number(driver.last_known_latitude),
              longitude: Number(driver.last_known_longitude)
            }
          : null,
      lastLocationUpdatedAt: toDate(driver.last_location_updated_at),
      shiftEndsAt: toDate(driver.shift_ends_at),
      shiftStartedAt: toDate(driver.shift_started_at),
      status: driver.status
    })
  );
  const plannedTransfers: PlannedTransfer[] = (plannedResult.data ?? [])
    .filter(
      (item) =>
        item.id !== transferRow.id &&
        item.assigned_driver_id &&
        item.estimated_arrival_at &&
        locationById.has(item.origin_location_id) &&
        locationById.has(item.destination_location_id)
    )
    .map((item) => ({
      assignedDriverId: item.assigned_driver_id ?? "",
      destination: locationById.get(
        item.destination_location_id
      ) as AssignmentLocation,
      estimatedArrivalAt: new Date(
        item.estimated_arrival_at ?? item.requested_pickup_at
      ),
      id: item.id,
      origin: locationById.get(item.origin_location_id) as AssignmentLocation,
      status: item.status
    }));

  await supabase
    .from("transfers")
    .update({ status: "assigning" })
    .eq("id", transferRow.id);

  await supabase.from("transfer_events").insert({
    actor_user_id: userId,
    event_type: "assignment_started",
    metadata: { source: "automatic" },
    transfer_id: transferRow.id
  });

  const result = selectBestAssignment({
    drivers,
    plannedTransfers,
    transfer: assignmentTransfer,
    vehicles
  });

  if (result.status === "needs_attention") {
    await supabase
      .from("transfers")
      .update({
        reassignment_reason: result.failureReason,
        status: "needs_attention"
      })
      .eq("id", transferRow.id);

    await supabase.from("transfer_assignment_attempts").insert({
      failure_reason: result.failureReason,
      metadata: {
        rejected: result.rejected
      },
      status: "failed",
      transfer_id: transferRow.id
    });

    await supabase.from("transfer_events").insert({
      actor_user_id: userId,
      event_type: "assignment_failed",
      metadata: {
        failureReason: result.failureReason,
        rejected: result.rejected
      },
      transfer_id: transferRow.id
    });

    await revalidateCoordinator();
    revalidatePath(`/coordinator/transfers/${transferRow.id}`);

    return {
      message: t("actions.autoAssignmentFailed", {
        reason: getAssignmentFailureReasonLabel(result.failureReason, t)
      }),
      status: "error"
    };
  }

  const best = result.bestCandidate;
  const { error: transferError } = await supabase
    .from("transfers")
    .update({
      assigned_driver_id: best.driver.id,
      assigned_vehicle_id: best.vehicle.id,
      assignment_type: best.isChained ? "chained" : "automatic",
      estimated_pickup_at: best.arrivalAtPickup.toISOString(),
      estimated_arrival_at: new Date(
        assignmentTransfer.requestedPickupAt.getTime() + 30 * 60 * 1000
      ).toISOString(),
      reassignment_reason: null,
      status: "assigned"
    })
    .eq("id", transferRow.id);

  if (transferError) {
    return {
      message: parseError(transferError, t),
      status: "error"
    };
  }

  await Promise.all([
    supabase
      .from("drivers")
      .update({
        assigned_vehicle_id: best.vehicle.id,
        status: "reserved"
      })
      .eq("id", best.driver.id)
      .eq("event_id", parsed.data.eventId),
    supabase
      .from("vehicles")
      .update({
        current_driver_id: best.driver.id,
        status: "assigned"
      })
      .eq("id", best.vehicle.id)
      .eq("event_id", parsed.data.eventId),
    supabase.from("transfer_assignment_attempts").insert({
      candidate_driver_id: best.driver.id,
      candidate_vehicle_id: best.vehicle.id,
      metadata: {
        cost: best.cost,
        isChained: best.isChained,
        rejected: result.rejected
      },
      score: best.cost,
      status: "confirmed",
      transfer_id: transferRow.id
    }),
    supabase.from("transfer_events").insert({
      actor_user_id: userId,
      event_type: "driver_assigned",
      metadata: {
        assignment_type: best.isChained ? "chained" : "automatic",
        cost: best.cost,
        driver_id: best.driver.id,
        vehicle_id: best.vehicle.id
      },
      transfer_id: transferRow.id
    }),
    supabase.from("transfer_events").insert({
      actor_user_id: userId,
      event_type: "vehicle_assigned",
      metadata: {
        assignment_type: best.isChained ? "chained" : "automatic",
        driver_id: best.driver.id,
        vehicle_id: best.vehicle.id
      },
      transfer_id: transferRow.id
    })
  ]);

  await revalidateCoordinator();
  revalidatePath(`/coordinator/transfers/${transferRow.id}`);
  revalidatePath(`/client/transfers/${transferRow.id}`);
  revalidatePath("/driver/dashboard");

  return {
    message: best.isChained
      ? t("actions.transferChainedAssigned")
      : t("actions.transferAutomaticallyAssigned"),
    status: "success"
  };
}

export async function driverUpdateTransferStatusAction(
  input: unknown
): Promise<ActionResult> {
  const t = await getActionTranslator();
  const parsed = driverTransferStatusSchema.safeParse(input);

  if (!parsed.success) {
    return {
      message: getValidationMessage(
        parsed.error.issues[0]?.message,
        t,
        "actions.reviewStatus"
      ),
      status: "error"
    };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("driver_update_transfer_status", {
    next_status: parsed.data.nextStatus,
    target_transfer_id: parsed.data.transferId
  });

  if (error) {
    return {
      message: parseError(error, t),
      status: "error"
    };
  }

  revalidatePath("/driver/dashboard");
  revalidatePath(`/client/transfers/${parsed.data.transferId}`);
  revalidatePath(`/coordinator/transfers/${parsed.data.transferId}`);
  await revalidateCoordinator();

  return {
    message: t("actions.statusUpdated"),
    status: "success"
  };
}
