import {
  isDriverLocationAuthorizationError,
  sendCurrentDriverLocation
} from "./location-client";

const mockRpc = jest.fn();
jest.mock("@mobile/services/supabase", () => ({
  getSupabaseClient: () => ({ rpc: mockRpc })
}));

describe("current Driver location RPC", () => {
  it("never sends Driver or user identity as client authority", async () => {
    mockRpc.mockResolvedValueOnce({
      data: { accepted: true, sequence: 7 },
      error: null
    });
    await sendCurrentDriverLocation("11111111-1111-4111-8111-111111111111", {
      accuracyMeters: 7,
      headingDegrees: null,
      installationId: "22222222-2222-4222-8222-222222222222",
      latitude: 39.5,
      longitude: 2.6,
      recordedAt: "2026-08-17T12:00:00.000Z",
      sequence: 7,
      source: "foreground",
      speedMetersPerSecond: null
    });
    const args = mockRpc.mock.calls[0]?.[1];
    expect(mockRpc).toHaveBeenCalledWith(
      "update_current_driver_location",
      expect.any(Object)
    );
    expect(args).not.toHaveProperty("driver_id");
    expect(args).not.toHaveProperty("user_id");
    expect(args).toMatchObject({
      target_sequence: 7,
      target_source: "foreground"
    });
  });

  it.each([
    "authentication_required",
    "active_driver_membership_required",
    "active_shift_required"
  ])(
    "classifies %s as a terminal tracking authorization error",
    async (reason) => {
      mockRpc.mockResolvedValueOnce({
        data: null,
        error: { message: `RPC rejected: ${reason}` }
      });

      const error = await sendCurrentDriverLocation(
        "11111111-1111-4111-8111-111111111111",
        {
          accuracyMeters: 7,
          headingDegrees: null,
          installationId: "22222222-2222-4222-8222-222222222222",
          latitude: 39.5,
          longitude: 2.6,
          recordedAt: "2026-09-26T12:00:00.000Z",
          sequence: 8,
          source: "background",
          speedMetersPerSecond: null
        }
      ).catch((caught: unknown) => caught);

      expect(isDriverLocationAuthorizationError(error)).toBe(true);
    }
  );
});
