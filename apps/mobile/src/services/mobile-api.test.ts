import type { MobileApiErrorResponse } from "@veyro/api-contracts";

import { mobileApiFetch, MobileApiError } from "./mobile-api";

const mockGetSession = jest.fn();

jest.mock("@mobile/config", () => ({
  publicConfig: { apiBaseUrl: "https://api.example.test" }
}));
jest.mock("@mobile/services/supabase", () => ({
  getSupabaseClient: () => ({
    auth: {
      getSession: mockGetSession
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
  beforeEach(() => {
    mockGetSession.mockResolvedValue({
      data: { session: { access_token: "test-access-token" } }
    });
  });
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

  it("does not start fetch for a caller signal already aborted", async () => {
    const controller = new AbortController();
    controller.abort("query-cancelled");
    const fetchMock = jest
      .spyOn(global, "fetch")
      .mockRejectedValue(new Error("fetch must not start"));

    await expect(
      mobileApiFetch("/cancelled", {}, controller.signal)
    ).rejects.toMatchObject({ name: "AbortError" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("does not start fetch when aborted during session lookup", async () => {
    let resolveSession: ((value: unknown) => void) | undefined;
    mockGetSession.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveSession = resolve;
      })
    );
    const fetchMock = jest.spyOn(global, "fetch");
    const controller = new AbortController();
    const request = mobileApiFetch(
      "/cancel-during-auth",
      {},
      controller.signal
    );

    controller.abort();
    resolveSession?.({
      data: { session: { access_token: "test-access-token" } }
    });

    await expect(request).rejects.toMatchObject({ name: "AbortError" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("cleans up normally after a successful request", async () => {
    const fetchMock = jest.spyOn(global, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), {
        headers: { "content-type": "application/json" },
        status: 200
      })
    );
    await expect(mobileApiFetch<{ ok: boolean }>("/ok")).resolves.toEqual({
      ok: true
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
