import { z } from "zod";

import type {
  DriverStatus,
  FitsStandardVehicle,
  IncidentStatus,
  LocationType,
  StandbyMode,
  TransferPriority,
  TransferStatus,
  VehicleStatus
} from "@veyro/domain";

export const TRANSFER_NOTES_MAX_LENGTH = 2000;

const optionalText = z
  .string()
  .trim()
  .nullish()
  .transform((value) => (value ? value : null));

export const transferNotesSchema = z
  .string()
  .trim()
  .max(TRANSFER_NOTES_MAX_LENGTH, "validation.transferNotesTooLong")
  .nullish()
  .transform((value) => (value ? value : null));

const geocodingProviderSchema = z.preprocess(
  (value) => (typeof value === "string" ? value.trim() : value),
  z.enum(["google", "legacy", "nominatim", "photon", "seed"], {
    error: "validation.addressSelectionRequired"
  })
);

const selectedAddressSchema = z.preprocess(
  (value) => (typeof value === "string" ? value.trim() : value),
  z.string().min(2, "validation.addressSelectionRequired")
);

function coordinateSchema({
  max,
  min,
  rangeMessage
}: {
  max: number;
  min: number;
  rangeMessage: string;
}) {
  return z
    .union([z.string(), z.number()])
    .transform((value) =>
      typeof value === "string" && value.trim() === ""
        ? Number.NaN
        : Number(value)
    )
    .refine((value) => Number.isFinite(value), "validation.coordinatesRequired")
    .refine((value) => value >= min && value <= max, rangeMessage);
}

const optionalDateTime = z
  .string()
  .trim()
  .nullish()
  .transform((value) => (value ? new Date(value).toISOString() : null));

const optionalUuid = z
  .string()
  .trim()
  .nullish()
  .transform((value) => (value ? value : null))
  .pipe(z.string().uuid().nullable());

const optionalPositiveInteger = z
  .preprocess(
    (value) =>
      value === "" || value === null || value === undefined ? null : value,
    z.coerce.number().int().min(1).max(180).nullable()
  )
  .default(null);

export const eventStatusSchema = z.enum([
  "draft",
  "active",
  "completed",
  "archived"
]);

export const createEventSchema = z
  .object({
    name: z.string().trim().min(2, "validation.eventNameRequired"),
    organizationName: z
      .string()
      .trim()
      .nullish()
      .transform((value) => (value ? value : "Veyro Operations")),
    slug: z
      .string()
      .trim()
      .nullish()
      .transform((value) => (value ? value : null)),
    startsAt: optionalDateTime,
    endsAt: optionalDateTime,
    timezone: z.string().trim().min(1).default("Europe/Madrid"),
    status: eventStatusSchema.default("active")
  })
  .strict()
  .refine(
    (value) =>
      !value.startsAt ||
      !value.endsAt ||
      new Date(value.endsAt).getTime() >= new Date(value.startsAt).getTime(),
    "validation.endAfterStart"
  );

export const locationTypeSchema = z.enum([
  "hotel",
  "airport",
  "venue",
  "standby",
  "restaurant",
  "parking",
  "other"
] satisfies [LocationType, ...LocationType[]]);

export const createLocationSchema = z
  .object({
    eventId: z.string().uuid(),
    name: z.string().trim().min(2, "validation.locationNameRequired"),
    address: z.string().trim().min(2, "validation.addressRequired"),
    formattedAddress: selectedAddressSchema,
    latitude: coordinateSchema({
      max: 90,
      min: -90,
      rangeMessage: "validation.invalidLatitude"
    }),
    longitude: coordinateSchema({
      max: 180,
      min: -180,
      rangeMessage: "validation.invalidLongitude"
    }),
    city: optionalText,
    region: optionalText,
    postalCode: optionalText,
    country: optionalText,
    countryCode: optionalText,
    placeId: optionalText,
    geocodingProvider: geocodingProviderSchema,
    markerAdjusted: z.coerce.boolean().default(false),
    allowDuplicate: z.coerce.boolean().default(false),
    type: locationTypeSchema.default("other"),
    instructions: optionalText,
    isActive: z.coerce.boolean().default(true)
  })
  .strict();

export const updateLocationSchema = createLocationSchema.extend({
  locationId: z.string().uuid()
});

export const vehicleStatusSchema = z.enum([
  "available",
  "assigned",
  "in_service",
  "maintenance",
  "out_of_service"
] satisfies [VehicleStatus, ...VehicleStatus[]]);

export const createVehicleSchema = z
  .object({
    eventId: z.string().uuid(),
    plate: z.string().trim().min(2, "validation.plateRequired"),
    make: z.string().trim().min(2, "validation.makeRequired"),
    model: z.string().trim().min(1, "validation.modelRequired"),
    capacity: z.coerce.number().int().min(1).max(99),
    category: z.string().trim().min(2).default("standard"),
    status: vehicleStatusSchema.default("available")
  })
  .strict();

export const driverStatusSchema = z.enum([
  "off_shift",
  "available",
  "standby",
  "reserved",
  "en_route_to_pickup",
  "waiting",
  "transporting",
  "break",
  "incident",
  "offline"
] satisfies [DriverStatus, ...DriverStatus[]]);

export const standbyModeSchema = z.enum([
  "general_availability",
  "scheduled_pickup",
  "shuttle_rotation"
] satisfies [StandbyMode, ...StandbyMode[]]);

export const addDriverSchema = z
  .object({
    email: z.string().trim().email("validation.emailRequired"),
    eventId: z.string().uuid(),
    firstName: z.string().trim().min(1, "validation.firstNameRequired"),
    internalCode: optionalText,
    lastName: z.string().trim().min(1, "validation.lastNameRequired"),
    notes: optionalText,
    phone: optionalText,
    preferredLocale: z.enum(["en", "es"]).default("en"),
    status: driverStatusSchema.default("off_shift"),
    shiftStartedAt: optionalDateTime,
    shiftEndsAt: optionalDateTime,
    assignedVehicleId: optionalText,
    standbyLocationId: optionalText,
    standbyMode: standbyModeSchema.default("general_availability"),
    standbyRouteDescription: optionalText,
    standbyFrequencyMinutes: optionalPositiveInteger,
    standbyInstructions: optionalText
  })
  .strict();

export const assignDriverVehicleSchema = z
  .object({
    eventId: z.string().uuid(),
    driverId: z.string().uuid(),
    vehicleId: optionalText
  })
  .strict();

export const assignDriverStandbySchema = z
  .object({
    eventId: z.string().uuid(),
    driverId: z.string().uuid(),
    standbyLocationId: optionalText
  })
  .strict();

export const driverShiftSchema = z
  .object({
    driverId: z.string().uuid()
  })
  .strict();

export const driverStandbySelectionSchema = z
  .object({
    driverId: z.string().uuid(),
    standbyLocationId: z.string().uuid(),
    standbyMode: standbyModeSchema.default("general_availability")
  })
  .strict();

export const driverLocationSchema = z
  .object({
    accuracyMeters: z.coerce.number().min(0).max(100000).nullish(),
    driverId: z.string().uuid(),
    eventId: z.string().uuid(),
    latitude: z.coerce.number().min(-90).max(90),
    longitude: z.coerce.number().min(-180).max(180),
    recordedAt: optionalDateTime
  })
  .strict();

export const mobileDriverLocationSchema = z
  .object({
    accuracyMeters: z.number().min(0).max(100000).nullish(),
    headingDegrees: z.number().min(0).max(360).nullish(),
    installationId: z.string().uuid(),
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
    recordedAt: z.string().datetime({ offset: true }),
    sequence: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
    source: z.enum(["foreground", "background"]),
    speedMetersPerSecond: z.number().min(0).max(200).nullish()
  })
  .strict();

export const transferPrioritySchema = z.enum([
  "normal",
  "high",
  "vip",
  "urgent"
] satisfies [TransferPriority, ...TransferPriority[]]);

export const fitsStandardVehicleSchema = z.enum([
  "yes",
  "no",
  "unsure"
] satisfies [FitsStandardVehicle, ...FitsStandardVehicle[]]);

const booleanString = z
  .union([z.boolean(), z.enum(["true", "false"])])
  .default(false)
  .transform((value) => value === true || value === "true");

export const createTransferSchema = z
  .object({
    destinationLocationId: z.string().uuid("validation.selectDestination"),
    eventId: z.string().uuid(),
    airline: optionalText,
    flightNumber: optionalText,
    flightOrigin: optionalText,
    flightScheduledArrival: optionalDateTime,
    flightTerminal: optionalText,
    fitsStandardVehicle: fitsStandardVehicleSchema.default("yes"),
    isFlightRelated: booleanString,
    luggageCount: z.coerce.number().int().min(0).max(20).default(0),
    notes: transferNotesSchema,
    originLocationId: z.string().uuid("validation.selectOrigin"),
    passengerCount: z.coerce.number().int().min(1).max(99),
    passengerReference: z
      .string()
      .trim()
      .min(2, "validation.passengerReferenceRequired"),
    pickupMode: z.enum(["now", "scheduled"]).default("now"),
    priority: transferPrioritySchema.default("normal"),
    requestedPickupAt: optionalDateTime
  })
  .strict()
  .refine(
    (value) => value.originLocationId !== value.destinationLocationId,
    "validation.originDestinationDifferent"
  )
  .refine(
    (value) => value.pickupMode === "now" || Boolean(value.requestedPickupAt),
    "validation.scheduledPickupRequired"
  )
  .refine(
    (value) => !value.isFlightRelated || Boolean(value.flightNumber),
    "validation.flightNumberRequired"
  );

export const updateTransferNotesSchema = z
  .object({
    notes: transferNotesSchema,
    transferId: z.string().uuid()
  })
  .strict();

export const cancelTransferSchema = z
  .object({
    transferId: z.string().uuid()
  })
  .strict();

export const transferRejectionReasonSchema = z.enum([
  "no_available_driver",
  "no_vehicle_capacity",
  "cannot_reach_pickup_in_time",
  "invalid_route_details",
  "operational_conflict",
  "other"
]);

export const rejectTransferSchema = z
  .object({
    note: z
      .string()
      .trim()
      .min(3, "validation.rejectionNoteRequired")
      .max(1000, "validation.rejectionNoteTooLong"),
    reason: transferRejectionReasonSchema,
    transferId: z.string().uuid()
  })
  .strict();

export const manualTransferAssignmentSchema = z
  .object({
    driverId: z.string().uuid("validation.selectDriver"),
    eventId: z.string().uuid(),
    transferId: z.string().uuid(),
    vehicleId: z.string().uuid("validation.selectVehicle")
  })
  .strict();

export const driverTransferStatusSchema = z
  .object({
    nextStatus: z.enum([
      "confirmed",
      "driver_en_route",
      "driver_arrived",
      "passenger_on_board",
      "completed"
    ] satisfies [TransferStatus, ...TransferStatus[]]),
    transferId: z.string().uuid()
  })
  .strict();

export const autoAssignTransferSchema = z
  .object({
    eventId: z.string().uuid(),
    transferId: z.string().uuid()
  })
  .strict();

export const incidentTypeSchema = z.enum([
  "delay",
  "vehicle_issue",
  "route_issue",
  "passenger_issue",
  "medical",
  "other"
]);

export const mobileDriverTransitionSchema = z
  .object({
    expectedStatus: z.enum([
      "assigned",
      "confirmed",
      "driver_en_route",
      "driver_arrived",
      "passenger_on_board",
      "in_progress"
    ]),
    idempotencyKey: z.string().uuid(),
    nextStatus: z.enum([
      "confirmed",
      "driver_en_route",
      "driver_arrived",
      "passenger_on_board",
      "completed"
    ]),
    transferId: z.string().uuid()
  })
  .strict();

export const mobileDriverIncidentSchema = z
  .object({
    clientMutationId: z.string().uuid(),
    description: z.string().trim().min(8).max(1000),
    transferId: z.string().uuid().nullish(),
    type: incidentTypeSchema
  })
  .strict();

export const createIncidentSchema = z
  .object({
    description: z
      .string()
      .trim()
      .min(8, "validation.incidentDescriptionRequired")
      .max(1000),
    driverId: z.string().uuid(),
    eventId: z.string().uuid(),
    transferId: optionalUuid,
    type: incidentTypeSchema.default("other")
  })
  .strict();

export const updateIncidentStatusSchema = z
  .object({
    eventId: z.string().uuid(),
    incidentId: z.string().uuid(),
    status: z.enum(["open", "under_review", "resolved", "dismissed"] satisfies [
      IncidentStatus,
      ...IncidentStatus[]
    ])
  })
  .strict();

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type CreateLocationInput = z.infer<typeof createLocationSchema>;
export type CreateVehicleInput = z.infer<typeof createVehicleSchema>;
export type AddDriverInput = z.infer<typeof addDriverSchema>;
export type CreateTransferInput = z.infer<typeof createTransferSchema>;
export type CreateIncidentInput = z.infer<typeof createIncidentSchema>;
export type MobileDriverLocationInput = z.infer<
  typeof mobileDriverLocationSchema
>;
export type MobileDriverTransitionInput = z.infer<
  typeof mobileDriverTransitionSchema
>;
export type MobileDriverIncidentInput = z.infer<
  typeof mobileDriverIncidentSchema
>;
