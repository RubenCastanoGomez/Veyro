import { mobileApiFetch } from "@mobile/services/mobile-api";

import { updateClientTransferNotes } from "./client.service";

jest.mock("@mobile/services/mobile-api", () => ({
  mobileApiFetch: jest.fn()
}));
jest.mock("@mobile/storage", () => ({
  cachedRequest: jest.fn()
}));

describe("Client service commands", () => {
  it("forwards the persisted outbox idempotency key for note updates", () => {
    jest.mocked(mobileApiFetch).mockResolvedValueOnce({
      updatedAt: "2026-09-01T10:01:00.000Z"
    });

    void updateClientTransferNotes({
      eventId: "event-a",
      expectedUpdatedAt: "2026-09-01T10:00:00.000Z",
      idempotencyKey: "11111111-1111-4111-8111-111111111111",
      notes: "Call on arrival",
      transferId: "transfer-a"
    });

    expect(mobileApiFetch).toHaveBeenCalledWith(
      "/api/mobile/v1/client/transfers/transfer-a/notes",
      expect.objectContaining({
        headers: {
          "Idempotency-Key": "11111111-1111-4111-8111-111111111111"
        },
        method: "PATCH"
      })
    );
  });
});
