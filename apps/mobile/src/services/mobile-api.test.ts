import type { MobileApiErrorResponse } from "@veyro/api-contracts";

import { mobileApiFetch, MobileApiError } from "./mobile-api";

jest.mock("@mobile/config", () => ({
  publicConfig: { apiBaseUrl: "https://api.example.test" }
}));
jest.mock("@mobile/services/supabase", () => ({
  getSupabaseClient: () => ({
    auth: {
      getSession: jest.fn().mockResolvedValue({
        data: { session: { access_token: "test-access-token" } }
      })
    }
  })
}));
jest.mock("expo-crypto", () => ({ randomUUID: () => "correlation-123" }));

describe("MobileApiError", () => {
  it("preserves support-safe server metadata", () => {
    const response: MobileApiErrorResponse = {
      error: {
        code: "conflict",
        correlationId: "correlation-123",
        messageKey: "errors.conflict",
        retryable: false
      }
    };
    const error = new MobileApiError(
      409,
      response.error.code,
      response.error.correlationId,
      response.error.retryable
    );
    expect(error.status).toBe(409);
    expect(error.code).toBe("conflict");
    expect(error.correlationId).toBe("correlation-123");
    expect(error.retryable).toBe(false);
  });
});

describe("mobileApiFetch", () => {
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it("fails a stalled request with a retryable timeout", async () => {
    jest.useFakeTimers();
    jest.spyOn(global, "fetch").mockImplementation(
      (_input, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () =>
            reject(new Error("aborted"))
          );
        })
    );

    const request = mobileApiFetch("/slow");
    const result = expect(request).rejects.toMatchObject({
      code: "request_timeout",
      retryable: true,
      status: 504
    });
    await Promise.resolve();
    await jest.advanceTimersByTimeAsync(15_000);

    await result;
  });

  it("propagates a caller signal aborted before fetch starts", async () => {
    const controller = new AbortController();
    controller.abort("query-cancelled");
    const fetchMock = jest
      .spyOn(global, "fetch")
      .mockImplementation((_input, init) => {
        expect(init?.signal?.aborted).toBe(true);
        expect(init?.signal?.reason).toBe("query-cancelled");
        return Promise.reject(new Error("caller-aborted"));
      });

    await expect(
      mobileApiFetch("/cancelled", {}, controller.signal)
    ).rejects.toThrow("caller-aborted");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
