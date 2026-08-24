import { createClientTransferIdempotencyManager } from "./client-idempotency";

const request = {
  destinationLocationId: "22222222-2222-4222-8222-222222222222",
  eventId: "33333333-3333-4333-8333-333333333333",
  fitsStandardVehicle: "yes" as const,
  isFlightRelated: false,
  luggageCount: 1,
  originLocationId: "11111111-1111-4111-8111-111111111111",
  passengerCount: 2,
  passengerReference: "Guest",
  pickupMode: "scheduled" as const,
  priority: "normal" as const,
  requestedPickupAt: "2026-08-24T18:30:00.000Z"
};

describe("Client transfer idempotency", () => {
  it("reuses one key for concurrent taps and retries of the same payload", () => {
    let sequence = 0;
    const manager = createClientTransferIdempotencyManager(
      () => `key-${++sequence}`
    );
    expect(manager.keyFor(request)).toBe("key-1");
    expect(manager.keyFor({ ...request })).toBe("key-1");
    expect(sequence).toBe(1);
  });

  it("rotates the key after success or a material payload change", () => {
    let sequence = 0;
    const manager = createClientTransferIdempotencyManager(
      () => `key-${++sequence}`
    );
    const first = manager.keyFor(request);
    manager.complete(first);
    expect(manager.keyFor(request)).toBe("key-2");
    expect(manager.keyFor({ ...request, passengerCount: 3 })).toBe("key-3");
  });
});
