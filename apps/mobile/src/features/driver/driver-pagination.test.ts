import {
  decodeDriverTransferCursor,
  DriverServiceError,
  encodeDriverTransferCursor
} from "./driver.service";

describe("Driver transfer pagination", () => {
  it("round-trips a stable pickup-time and transfer-id cursor", () => {
    const row = {
      id: "11111111-1111-4111-8111-111111111111",
      requested_pickup_at: "2026-08-17T12:00:00.000Z"
    };

    expect(decodeDriverTransferCursor(encodeDriverTransferCursor(row))).toEqual(
      {
        id: row.id,
        requestedPickupAt: row.requested_pickup_at
      }
    );
  });

  it("rejects malformed cursors instead of issuing an ambiguous query", () => {
    expect(() => decodeDriverTransferCursor("not-a-cursor")).toThrow(
      new DriverServiceError("invalid_transfer_cursor")
    );
  });
});
