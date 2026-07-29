"use server";

import { randomUUID } from "node:crypto";

import { revalidatePath } from "next/cache";

import { createSupabaseAdminClient } from "@/lib/supabase/admin";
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
  updateLocationSchema,
  updateTransferNotesSchema
} from "@/lib/validation/operations";
import { getRequiredVehicleCapacity } from "@/lib/assignment-engine";
import { getServerDictionary } from "@/i18n/server";
import { translate } from "@/i18n/dictionaries";
import { normalizeAssignmentFailureReason } from "./assignment-reasons";
import {
  getInternalErrorMessage,
  getSafeActionErrorMessage
} from "@/lib/security/safe-error";
import { checkRateLimit } from "@/lib/security/rate-limit";
import type { ActionResult } from "./types";
import { assignTransferAutomatically } from "./automatic-assignment";
import { requiresTransferCapacityReview } from "./capacity";
import { markDriverArrivedAtPickupAction } from "./driver-arrival";
import { canClientEditTransferNotes } from "./transfer-notes";

const activeDriverTransferStatuses = [
  "assigned",
  "confirmed",
  "driver_en_route",
  "driver_arrived",
  "passenger_on_board",
  "in_progress"
] as const;

function parseError(
  _error: unknown,
  t?: (key: string, params?: Record<string, string | number>) => string
): string {
  return getSafeActionErrorMessage(t);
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
  const key = normalizeAssignmentFailureReason(reason);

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

async function getAuthorizedCurrentDriver() {
  const t = await getActionTranslator();
  const auth = await getSignedInUserId();

  if (auth.error || !auth.userId) {
    return { driver: null, error: auth.error, supabase: auth.supabase };
  }

  const eventId = await getActiveEventIdFromCookie();
  const access = eventId
    ? await getEventAccessForUser(auth.userId, eventId)
    : null;

  if (!eventId || access?.role !== "driver") {
    return {
      driver: null,
      error: t("actions.shiftPermission"),
      supabase: auth.supabase
    };
  }

  const { data: driver, error } = await auth.supabase
    .from("drivers")
    .select("*")
    .eq("event_id", eventId)
    .eq("user_id", auth.userId)
    .maybeSingle();

  if (error || !driver) {
    return {
      driver: null,
      error: error ? parseError(error, t) : t("actions.shiftPermission"),
      supabase: auth.supabase
    };
  }

  return { driver, error: null, supabase: auth.supabase };
}

function getShiftActionError(
  error: unknown,
  t: (key: string, params?: Record<string, string | number>) => string,
  fallbackKey: "actions.shiftStartFailed" | "actions.shiftEndFailed"
) {
  const message = getInternalErrorMessage(error);

  if (message.includes("active_transfer_exists")) {
    return t("actions.endShiftBlocked");
  }

  if (
    message.includes("authentication_required") ||
    message.includes("active_driver_membership_required")
  ) {
    return t("actions.shiftPermission");
  }

  if (message.includes("no_active_shift")) {
    return t("actions.noActiveShift");
  }

  return t(fallbackKey);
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

export async function startShiftAction(): Promise<ActionResult> {
  const t = await getActionTranslator();

  const {
    driver,
    error: authError,
    supabase
  } = await getAuthorizedCurrentDriver();

  if (authError || !driver) {
    return {
      message: authError ?? t("actions.shiftPermission"),
      status: "error"
    };
  }

  const { data: shift, error } = await supabase.rpc("start_driver_shift", {
    target_event_id: driver.event_id
  });

  if (error) {
    return {
      message: getShiftActionError(error, t, "actions.shiftStartFailed"),
      status: "error"
    };
  }

  revalidatePath("/driver/dashboard");
  revalidatePath("/coordinator/drivers");
  revalidatePath("/coordinator/live-map");
  revalidatePath("/coordinator/operations");

  return {
    id: shift.id,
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

  const { driver, error: authError } = await getAuthorizedDriver(
    parsed.data.driverId
  );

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

  const admin = createSupabaseAdminClient();
  const { error } = await admin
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

  const admin = createSupabaseAdminClient();
  const { error } = await admin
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

export async function endShiftAction(): Promise<ActionResult> {
  const t = await getActionTranslator();

  const {
    driver,
    error: authError,
    supabase
  } = await getAuthorizedCurrentDriver();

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

  const { data: shift, error } = await supabase.rpc("end_driver_shift", {
    target_event_id: driver.event_id
  });

  if (error) {
    return {
      message: getShiftActionError(error, t, "actions.shiftEndFailed"),
      status: "error"
    };
  }

  revalidatePath("/driver/dashboard");
  revalidatePath("/coordinator/drivers");
  revalidatePath(`/coordinator/drivers/${driver.id}`);
  revalidatePath("/coordinator/live-map");
  revalidatePath("/coordinator/operations");

  return {
    id: shift.id,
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

  const { data: activeShift } = await supabase
    .from("driver_shifts")
    .select("id")
    .eq("event_id", activeEventId)
    .eq("driver_id", driver.id)
    .eq("status", "active")
    .maybeSingle();

  if (!activeShift) {
    return {
      message: t("actions.startShiftBeforeLocation"),
      status: "error"
    };
  }

  if (
    parsed.data.recordedAt &&
    new Date(parsed.data.recordedAt).getTime() > Date.now() + 5 * 60 * 1000
  ) {
    return {
      message: t("actions.reviewLocation"),
      status: "error"
    };
  }

  const rateLimit = checkRateLimit({
    key: `driver-location:${activeEventId}:${driver.id}`,
    limit: 60,
    windowMs: 60_000
  });

  if (rateLimit.limited) {
    return {
      message: t("auth.rateLimited", {
        seconds: rateLimit.retryAfterSeconds
      }),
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

  const rateLimit = checkRateLimit({
    key: `transfer-create:${parsed.data.eventId}:${userId}`,
    limit: 10,
    windowMs: 10 * 60 * 1000
  });

  if (rateLimit.limited) {
    return {
      message: t("auth.rateLimited", {
        seconds: rateLimit.retryAfterSeconds
      }),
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

  const { data: transferLocations } = await supabase
    .from("event_locations")
    .select("id")
    .eq("event_id", parsed.data.eventId)
    .in("id", [
      parsed.data.originLocationId,
      parsed.data.destinationLocationId
    ]);

  if ((transferLocations ?? []).length !== 2) {
    return {
      message: t("actions.transferInvalidLocations"),
      status: "error"
    };
  }

  const transferId = randomUUID();
  const admin = createSupabaseAdminClient();
  const requiresCapacityReview = requiresTransferCapacityReview({
    fitsStandardVehicle: parsed.data.fitsStandardVehicle,
    luggageCount: parsed.data.luggageCount,
    passengerCount: parsed.data.passengerCount
  });
  const { error: transferError } = await admin.from("transfers").insert({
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

  await admin.from("transfer_events").insert({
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

  let assignmentStatus: "assigned" | "needs_attention" = "needs_attention";

  try {
    const assignment = await assignTransferAutomatically({
      actorUserId: userId,
      eventId: parsed.data.eventId,
      source: "transfer_created",
      transferId
    });
    assignmentStatus =
      assignment.status === "assigned" ? "assigned" : "needs_attention";
  } catch (error) {
    console.error("[assignment] transfer creation assignment failed", {
      errorName: error instanceof Error ? error.name : "unknown",
      transferId
    });
    await admin
      .from("transfers")
      .update({
        reassignment_reason: "assignment_service_unavailable",
        status: "needs_attention"
      })
      .eq("id", transferId)
      .eq("client_id", userId);
  }

  await revalidateClientTransfers();
  await revalidateCoordinator();

  return {
    id: transferId,
    message:
      assignmentStatus === "assigned"
        ? t("actions.transferRequestedAndAssigned")
        : t("actions.transferRequestedNeedsAttention"),
    status: "success"
  };
}

export async function updateTransferNotesAction(
  input: unknown
): Promise<ActionResult> {
  const t = await getActionTranslator();
  const parsed = updateTransferNotesSchema.safeParse(input);

  if (!parsed.success) {
    return {
      message: getValidationMessage(
        parsed.error.issues[0]?.message,
        t,
        "actions.transferNotesUpdateFailed"
      ),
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

  const activeEventId = await getActiveEventIdFromCookie();

  if (!activeEventId) {
    return {
      message: t("actions.eventContextRequired"),
      status: "error"
    };
  }

  const access = await getEventAccessForUser(userId, activeEventId);

  if (access?.role !== "client" && access?.role !== "coordinator") {
    return {
      message: t("actions.transferNotesPermission"),
      status: "error"
    };
  }

  try {
    const admin = createSupabaseAdminClient();
    const { data: transfer, error: transferError } = await admin
      .from("transfers")
      .select("id, client_id, event_id, notes, status")
      .eq("id", parsed.data.transferId)
      .eq("event_id", activeEventId)
      .maybeSingle();

    if (transferError || !transfer) {
      return {
        message: t("actions.transferNotFound"),
        status: "error"
      };
    }

    if (
      access.role === "client" &&
      (transfer.client_id !== userId ||
        !canClientEditTransferNotes(transfer.status))
    ) {
      return {
        message:
          transfer.client_id === userId
            ? t("actions.transferNotesNotEditable")
            : t("actions.transferNotesPermission"),
        status: "error"
      };
    }

    if (transfer.notes === parsed.data.notes) {
      return {
        message: t("actions.transferNotesUpdated"),
        status: "success"
      };
    }

    const { error: updateError } = await admin
      .from("transfers")
      .update({ notes: parsed.data.notes })
      .eq("id", transfer.id)
      .eq("event_id", activeEventId);

    if (updateError) {
      return {
        message: t("actions.transferNotesUpdateFailed"),
        status: "error"
      };
    }

    await admin.from("transfer_events").insert({
      actor_user_id: userId,
      event_type: "transfer_note_updated",
      metadata: {
        actor_role: access.role,
        has_note: Boolean(parsed.data.notes)
      },
      transfer_id: transfer.id
    });

    await revalidateClientTransfers();
    await revalidateCoordinator();
    revalidatePath(`/client/transfers/${transfer.id}`);
    revalidatePath(`/coordinator/transfers/${transfer.id}`);
    revalidatePath("/driver/dashboard");
    revalidatePath("/driver/transfers");

    return {
      message: t("actions.transferNotesUpdated"),
      status: "success"
    };
  } catch {
    return {
      message: t("actions.transferNotesUpdateFailed"),
      status: "error"
    };
  }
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

  const { error: authError, userId } = await getSignedInUserId();

  if (authError || !userId) {
    return {
      message: authError ?? t("actions.signInRequired"),
      status: "error"
    };
  }

  const activeEventId = await getActiveEventIdFromCookie();
  const access = activeEventId
    ? await getEventAccessForUser(userId, activeEventId)
    : null;

  if (!activeEventId || access?.role !== "client") {
    return {
      message: t("actions.transferNotFound"),
      status: "error"
    };
  }

  const rateLimit = checkRateLimit({
    key: `transfer-cancel:${activeEventId}:${userId}`,
    limit: 20,
    windowMs: 10 * 60 * 1000
  });

  if (rateLimit.limited) {
    return {
      message: t("auth.rateLimited", {
        seconds: rateLimit.retryAfterSeconds
      }),
      status: "error"
    };
  }

  const admin = createSupabaseAdminClient();
  const { data: transfer, error: transferReadError } = await admin
    .from("transfers")
    .select("id, client_id, event_id, status")
    .eq("id", parsed.data.transferId)
    .eq("event_id", activeEventId)
    .eq("client_id", userId)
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

  const { data: cancelledTransfer, error } = await admin
    .from("transfers")
    .update({ status: "cancelled" })
    .eq("id", parsed.data.transferId)
    .eq("event_id", activeEventId)
    .eq("client_id", userId)
    .in("status", ["requested", "assigning", "assigned", "confirmed"])
    .select("id")
    .maybeSingle();

  if (error || !cancelledTransfer) {
    return {
      message: parseError(error, t),
      status: "error"
    };
  }

  await admin.from("transfer_events").insert({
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
    ["completed", "cancelled", "rejected", "no_show"].includes(
      transferResult.data.status
    )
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

  const { error: authError, userId } = await getSignedInUserId();

  if (authError || !userId) {
    return {
      message: authError ?? t("actions.signInRequired"),
      status: "error"
    };
  }

  const outcome = await assignTransferAutomatically({
    actorUserId: userId,
    eventId: parsed.data.eventId,
    source: "coordinator",
    transferId: parsed.data.transferId
  });

  await revalidateCoordinator();
  revalidatePath(`/coordinator/transfers/${parsed.data.transferId}`);
  revalidatePath(`/client/transfers/${parsed.data.transferId}`);
  revalidatePath("/driver/dashboard");

  if (outcome.status === "not_eligible") {
    return {
      message: t("actions.transferNotPendingAssignment"),
      status: "error"
    };
  }

  if (outcome.status === "needs_attention") {
    return {
      message: t("actions.autoAssignmentFailed", {
        reason: getAssignmentFailureReasonLabel(outcome.reason, t)
      }),
      status: "error"
    };
  }

  return {
    message: outcome.candidate.isChained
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

  if (parsed.data.nextStatus === "driver_arrived") {
    return markDriverArrivedAtPickupAction({
      transferId: parsed.data.transferId
    });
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
