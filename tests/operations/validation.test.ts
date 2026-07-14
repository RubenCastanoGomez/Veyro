import { describe, expect, it } from "vitest";

import {
  addDriverSchema,
  createEventSchema,
  createLocationSchema,
  createTransferSchema,
  driverLocationSchema,
  driverStandbySelectionSchema
} from "@/lib/validation/operations";
import { requiresTransferCapacityReview } from "@/features/operations/capacity";

const eventId = "11111111-1111-4111-8111-111111111111";
const vehicleId = "33333333-3333-4333-8333-333333333333";
const originLocationId = "44444444-4444-4444-8444-444444444444";
const destinationLocationId = "55555555-5555-4555-8555-555555555555";

describe("operations validation", () => {
  it("accepts transformed nullable optional fields when adding drivers", () => {
    const parsed = addDriverSchema.parse({
      assignedVehicleId: vehicleId,
      email: "driver@example.com",
      eventId,
      firstName: "Demo",
      internalCode: "DRV-01",
      lastName: "Driver",
      notes: "",
      phone: "+34600000000",
      preferredLocale: "en",
      shiftEndsAt: "2026-07-03T14:51",
      shiftStartedAt: "2026-06-30T14:51",
      standbyLocationId: null,
      standbyMode: "shuttle_rotation",
      standbyRouteDescription: "Hotel to venue loop",
      standbyFrequencyMinutes: "",
      standbyInstructions: "Load at main entrance",
      status: "available"
    });

    expect(parsed.standbyLocationId).toBeNull();
    expect(parsed.assignedVehicleId).toBe(vehicleId);
    expect(parsed.email).toBe("driver@example.com");
    expect(parsed.standbyMode).toBe("shuttle_rotation");
    expect(parsed.standbyFrequencyMinutes).toBeNull();
    expect(() => addDriverSchema.parse(parsed)).not.toThrow();
  });

  it("accepts transformed nullable optional fields when creating events", () => {
    const parsed = createEventSchema.parse({
      endsAt: null,
      name: "Mallorca ATP 250 Championship",
      organizationName: null,
      slug: null,
      startsAt: null,
      status: "active",
      timezone: "Europe/Madrid"
    });

    expect(parsed.organizationName).toBe("Veyro Operations");
    expect(parsed.slug).toBeNull();
    expect(() => createEventSchema.parse(parsed)).not.toThrow();
  });

  it("accepts nullable instructions for locations", () => {
    const parsed = createLocationSchema.parse({
      address: "Palma de Mallorca Airport, Palma, Spain",
      formattedAddress: "Palma de Mallorca Airport, Palma, Spain",
      eventId,
      geocodingProvider: "google",
      instructions: null,
      isActive: true,
      latitude: 39.5517,
      longitude: 2.7388,
      markerAdjusted: true,
      name: "Palma Airport",
      placeId: "google-place",
      type: "airport"
    });

    expect(parsed.instructions).toBeNull();
    expect(parsed.formattedAddress).toBe(
      "Palma de Mallorca Airport, Palma, Spain"
    );
    expect(parsed.markerAdjusted).toBe(true);
    expect(() => createLocationSchema.parse(parsed)).not.toThrow();
  });

  it("requires selected address coordinates for locations", () => {
    expect(() =>
      createLocationSchema.parse({
        address: "Typed but not selected",
        eventId,
        instructions: null,
        isActive: true,
        latitude: "",
        longitude: "",
        name: "Unconfirmed address",
        type: "hotel"
      })
    ).toThrow();

    expect(() =>
      createLocationSchema.parse({
        address: "Invalid latitude",
        eventId,
        formattedAddress: "Invalid latitude",
        geocodingProvider: "photon",
        latitude: 120,
        longitude: 2.7388,
        name: "Invalid point",
        type: "hotel"
      })
    ).toThrow();
  });

  it("validates immediate and scheduled transfers", () => {
    const immediate = createTransferSchema.parse({
      destinationLocationId,
      eventId,
      notes: "",
      originLocationId,
      passengerCount: "2",
      passengerReference: "Guest 42",
      pickupMode: "now",
      priority: "normal",
      requestedPickupAt: null
    });

    expect(immediate.notes).toBeNull();
    expect(immediate.luggageCount).toBe(0);
    expect(immediate.fitsStandardVehicle).toBe("yes");
    expect(immediate.passengerCount).toBe(2);

    expect(() =>
      createTransferSchema.parse({
        destinationLocationId,
        eventId,
        originLocationId,
        passengerCount: 1,
        passengerReference: "Guest 43",
        pickupMode: "scheduled",
        priority: "vip",
        requestedPickupAt: null
      })
    ).toThrow();
  });

  it("validates transfer luggage, capacity confidence and flight fields", () => {
    const transfer = createTransferSchema.parse({
      destinationLocationId,
      eventId,
      fitsStandardVehicle: "unsure",
      flightNumber: "EW2586",
      flightScheduledArrival: "2026-07-01T16:35:00.000Z",
      isFlightRelated: "true",
      luggageCount: "3",
      originLocationId,
      passengerCount: "2",
      passengerReference: "Guest Flight",
      pickupMode: "scheduled",
      priority: "high",
      requestedPickupAt: "2026-07-01T17:10"
    });

    expect(transfer.isFlightRelated).toBe(true);
    expect(transfer.flightNumber).toBe("EW2586");
    expect(transfer.flightScheduledArrival).toBe("2026-07-01T16:35:00.000Z");
    expect(transfer.fitsStandardVehicle).toBe("unsure");
    expect(transfer.luggageCount).toBe(3);

    expect(() =>
      createTransferSchema.parse({
        destinationLocationId,
        eventId,
        isFlightRelated: true,
        originLocationId,
        passengerCount: 1,
        passengerReference: "Missing Flight",
        pickupMode: "now",
        priority: "normal"
      })
    ).toThrow();
  });

  it("marks doubtful capacity requests for coordinator review", () => {
    expect(
      requiresTransferCapacityReview({
        fitsStandardVehicle: "no",
        luggageCount: 1,
        passengerCount: 1
      })
    ).toBe(true);
    expect(
      requiresTransferCapacityReview({
        fitsStandardVehicle: "unsure",
        luggageCount: 1,
        passengerCount: 1
      })
    ).toBe(true);
    expect(
      requiresTransferCapacityReview({
        fitsStandardVehicle: "yes",
        luggageCount: 8,
        passengerCount: 2
      })
    ).toBe(true);
    expect(
      requiresTransferCapacityReview({
        fitsStandardVehicle: "yes",
        luggageCount: 0,
        passengerCount: 2
      })
    ).toBe(false);
  });

  it("validates driver location updates", () => {
    const parsed = driverLocationSchema.parse({
      accuracyMeters: "12.5",
      driverId: "66666666-6666-4666-8666-666666666666",
      eventId,
      latitude: "39.57",
      longitude: "2.65",
      recordedAt: "2026-06-29T12:00:00.000Z"
    });

    expect(parsed.accuracyMeters).toBe(12.5);
    expect(parsed.latitude).toBe(39.57);
    expect(parsed.recordedAt).toBe("2026-06-29T12:00:00.000Z");
  });

  it("rejects driver locations outside valid coordinate ranges", () => {
    expect(() =>
      driverLocationSchema.parse({
        driverId: "66666666-6666-4666-8666-666666666666",
        eventId,
        latitude: 91,
        longitude: -181
      })
    ).toThrow();
  });

  it("validates driver standby selection", () => {
    const parsed = driverStandbySelectionSchema.parse({
      driverId: "66666666-6666-4666-8666-666666666666",
      standbyLocationId: originLocationId
    });

    expect(parsed.standbyMode).toBe("general_availability");
    expect(parsed.standbyLocationId).toBe(originLocationId);
  });
});
