import { describe, expect, it, vi } from "vitest";

import {
  createFallbackRoutingProvider,
  createHaversineRoutingProvider,
  createTomTomRoutingProvider,
  defaultAssignmentConfig,
  RoutingProviderError,
  travelMinutes
} from "@/lib/assignment-engine";

describe("Haversine routing provider", () => {
  it("returns normalized low-confidence distance and duration", async () => {
    const provider = createHaversineRoutingProvider(defaultAssignmentConfig);
    const estimate = await provider.estimateTravelTime(
      { latitude: 39.57, longitude: 2.65 },
      { latitude: 39.5517, longitude: 2.7388 }
    );

    expect(estimate.provider).toBe("haversine");
    expect(estimate.confidence).toBe("low");
    expect(estimate.distanceMeters).toBeGreaterThan(7000);
    expect(estimate.durationSeconds).toBeGreaterThan(0);
    expect(travelMinutes(estimate)).toBeGreaterThan(10);
  });

  it("enforces the minimum estimate for very short routes", async () => {
    const provider = createHaversineRoutingProvider(defaultAssignmentConfig);
    const estimate = await provider.estimateTravelTime(
      { latitude: 39.57, longitude: 2.65 },
      { latitude: 39.57, longitude: 2.65 }
    );

    expect(travelMinutes(estimate)).toBe(
      defaultAssignmentConfig.minimumTravelMinutes
    );
  });
});

describe("TomTom routing provider", () => {
  it("returns a road route with live traffic and caches identical requests", async () => {
    let requestedInput: RequestInfo | URL | null = null;
    const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
      requestedInput = input;
      return new Response(
        JSON.stringify({
          routes: [
            {
              legs: [
                {
                  points: [
                    { latitude: 39.57, longitude: 2.65 },
                    { latitude: 39.56, longitude: 2.69 },
                    { latitude: 39.5517, longitude: 2.7388 }
                  ]
                }
              ],
              summary: {
                lengthInMeters: 12_400,
                noTrafficTravelTimeInSeconds: 900,
                trafficDelayInSeconds: 240,
                travelTimeInSeconds: 1_140
              }
            }
          ]
        }),
        { status: 200 }
      );
    });
    const provider = createTomTomRoutingProvider({
      apiKey: "test-key",
      fetchImpl
    });
    const from = { latitude: 39.57, longitude: 2.65 };
    const to = { latitude: 39.5517, longitude: 2.7388 };
    const departureAt = new Date("2030-07-15T12:00:00.000Z");
    const estimate = await provider.estimateTravelTime(from, to, {
      departureAt
    });
    const cached = await provider.estimateTravelTime(from, to, {
      departureAt
    });
    const geometry = await provider.getRouteGeometry(from, to, {
      departureAt
    });
    const requestedUrl = new URL(String(requestedInput));

    expect(estimate).toEqual({
      confidence: "high",
      distanceMeters: 12_400,
      durationSeconds: 1_140,
      noTrafficDurationSeconds: 900,
      provider: "tomtom",
      trafficDelaySeconds: 240
    });
    expect(cached).toEqual(estimate);
    expect(geometry).toEqual({
      ...estimate,
      points: [from, { latitude: 39.56, longitude: 2.69 }, to]
    });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(requestedUrl.searchParams.get("traffic")).toBe("true");
    expect(requestedUrl.searchParams.get("routeType")).toBe("fastest");
    expect(requestedUrl.searchParams.get("computeTravelTimeFor")).toBe("all");
    expect(requestedUrl.searchParams.get("routeRepresentation")).toBe(
      "polyline"
    );
    expect(requestedUrl.searchParams.get("departAt")).toBe(
      "2030-07-15T12:00:00Z"
    );
  });

  it("resolves a zero-distance leg without calling TomTom", async () => {
    const fetchImpl = vi.fn();
    const provider = createTomTomRoutingProvider({
      apiKey: "test-key",
      fetchImpl
    });
    const point = { latitude: 39.5517, longitude: 2.7388 };

    await expect(provider.estimateTravelTime(point, point)).resolves.toEqual({
      confidence: "high",
      distanceMeters: 0,
      durationSeconds: 0,
      noTrafficDurationSeconds: 0,
      provider: "tomtom",
      trafficDelaySeconds: 0
    });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it.each([
    [429, "routing_rate_limited"],
    [503, "routing_unavailable"]
  ] as const)("returns a sanitized error for HTTP %s", async (status, code) => {
    const provider = createTomTomRoutingProvider({
      apiKey: "test-key",
      fetchImpl: vi.fn(async () => new Response(null, { status }))
    });

    await expect(
      provider.estimateTravelTime(
        { latitude: 39.57, longitude: 2.65 },
        { latitude: 39.5517, longitude: 2.7388 }
      )
    ).rejects.toMatchObject({ code, message: code });
  });

  it("rejects an invalid provider response", async () => {
    const provider = createTomTomRoutingProvider({
      apiKey: "test-key",
      fetchImpl: vi.fn(
        async () =>
          new Response(JSON.stringify({ routes: [] }), { status: 200 })
      )
    });

    await expect(
      provider.estimateTravelTime(
        { latitude: 39.57, longitude: 2.65 },
        { latitude: 39.5517, longitude: 2.7388 }
      )
    ).rejects.toMatchObject({
      code: "routing_invalid_response"
    });
  });

  it("rejects route geometry when the provider omits road points", async () => {
    const provider = createTomTomRoutingProvider({
      apiKey: "test-key",
      fetchImpl: vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              routes: [
                {
                  summary: {
                    lengthInMeters: 1_200,
                    travelTimeInSeconds: 300
                  }
                }
              ]
            }),
            { status: 200 }
          )
      )
    });

    await expect(
      provider.getRouteGeometry(
        { latitude: 39.57, longitude: 2.65 },
        { latitude: 39.5517, longitude: 2.7388 }
      )
    ).rejects.toMatchObject({ code: "routing_invalid_response" });
  });

  it("sanitizes provider timeouts", async () => {
    const provider = createTomTomRoutingProvider({
      apiKey: "test-key",
      fetchImpl: vi.fn((_input: RequestInfo | URL, init?: RequestInit) => {
        void _input;
        return new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () =>
            reject(new Error("aborted"))
          );
        });
      }),
      timeoutMs: 1
    });

    await expect(
      provider.estimateTravelTime(
        { latitude: 39.57, longitude: 2.65 },
        { latitude: 39.5517, longitude: 2.7388 }
      )
    ).rejects.toMatchObject({ code: "routing_unavailable" });
  });

  it("requires a server-side API key when estimating", async () => {
    const provider = createTomTomRoutingProvider({ apiKey: "" });

    await expect(
      provider.estimateTravelTime(
        { latitude: 39.57, longitude: 2.65 },
        { latitude: 39.5517, longitude: 2.7388 }
      )
    ).rejects.toEqual(new RoutingProviderError("provider_not_configured"));
  });
});

describe("routing fallback", () => {
  it.each([
    "provider_not_configured",
    "routing_invalid_response",
    "routing_rate_limited",
    "routing_unavailable"
  ] as const)("falls back to Haversine after %s", async (code) => {
    const provider = createFallbackRoutingProvider({
      fallback: createHaversineRoutingProvider(defaultAssignmentConfig),
      primary: {
        name: "tomtom",
        estimateTravelTime: vi.fn(async () => {
          throw new RoutingProviderError(code);
        })
      }
    });
    const estimate = await provider.estimateTravelTime(
      { latitude: 39.57, longitude: 2.65 },
      { latitude: 39.5517, longitude: 2.7388 }
    );

    expect(estimate.provider).toBe("haversine");
    expect(estimate.confidence).toBe("low");
    expect(estimate.fallbackReason).toBe(code);
  });
});
