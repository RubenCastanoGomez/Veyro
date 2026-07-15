import { haversineDistanceKm } from "./distance";
import type {
  AssignmentConfig,
  GeoPoint,
  RouteGeometryProvider,
  RoutingOptions,
  RoutingProvider,
  TravelEstimate
} from "./types";

type TomTomRoutingProviderConfig = {
  apiKey: string;
  baseUrl?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
};

type FallbackRoutingProviderConfig = {
  fallback: RoutingProvider;
  primary: RoutingProvider;
};

type TomTomRouteResponse = {
  routes?: Array<{
    legs?: Array<{
      points?: Array<{
        latitude?: number;
        longitude?: number;
      }>;
    }>;
    summary?: {
      lengthInMeters?: number;
      noTrafficTravelTimeInSeconds?: number;
      trafficDelayInSeconds?: number;
      travelTimeInSeconds?: number;
    };
  }>;
};

type TomTomRouteResult = {
  estimate: TravelEstimate;
  points: GeoPoint[];
};

export class RoutingProviderError extends Error {
  constructor(
    readonly code:
      | "provider_not_configured"
      | "routing_invalid_response"
      | "routing_rate_limited"
      | "routing_unavailable",
    options?: ErrorOptions
  ) {
    super(code, options);
    this.name = "RoutingProviderError";
  }
}

function assertCoordinate(point: GeoPoint) {
  if (
    !Number.isFinite(point.latitude) ||
    point.latitude < -90 ||
    point.latitude > 90 ||
    !Number.isFinite(point.longitude) ||
    point.longitude < -180 ||
    point.longitude > 180
  ) {
    throw new RoutingProviderError("routing_invalid_response");
  }
}

function routeCacheKey(
  from: GeoPoint,
  to: GeoPoint,
  departureAt?: Date
): string {
  const departureBucket = departureAt
    ? Math.floor(departureAt.getTime() / (5 * 60 * 1000))
    : "now";

  return [
    from.latitude.toFixed(5),
    from.longitude.toFixed(5),
    to.latitude.toFixed(5),
    to.longitude.toFixed(5),
    departureBucket
  ].join(":");
}

function tomTomDepartureAt(departureAt?: Date): string {
  if (!departureAt || departureAt.getTime() <= Date.now() + 60_000) {
    return "now";
  }

  return departureAt.toISOString().replace(/\.\d{3}Z$/, "Z");
}

function normalizeTomTomPoints(
  route: NonNullable<TomTomRouteResponse["routes"]>[number]
): GeoPoint[] {
  const points = (route.legs ?? []).flatMap((leg) => leg.points ?? []);

  return points.reduce<GeoPoint[]>((normalized, point) => {
    if (
      !Number.isFinite(point.latitude) ||
      !Number.isFinite(point.longitude) ||
      (point.latitude ?? 91) < -90 ||
      (point.latitude ?? 91) > 90 ||
      (point.longitude ?? 181) < -180 ||
      (point.longitude ?? 181) > 180
    ) {
      return normalized;
    }

    const next = {
      latitude: point.latitude as number,
      longitude: point.longitude as number
    };
    const previous = normalized.at(-1);

    if (
      previous?.latitude === next.latitude &&
      previous.longitude === next.longitude
    ) {
      return normalized;
    }

    normalized.push(next);
    return normalized;
  }, []);
}

export function createHaversineRoutingProvider(
  config: Pick<
    AssignmentConfig,
    "averageKph" | "minimumTravelMinutes" | "urbanFactor"
  >
): RoutingProvider {
  return {
    name: "haversine",
    async estimateTravelTime(
      from: GeoPoint,
      to: GeoPoint
    ): Promise<TravelEstimate> {
      const distanceMeters = Math.round(haversineDistanceKm(from, to) * 1000);
      const rawSeconds =
        (distanceMeters / 1000 / config.averageKph) * 3600 * config.urbanFactor;
      const durationSeconds = Math.max(
        config.minimumTravelMinutes * 60,
        Math.ceil(rawSeconds)
      );

      return {
        confidence: "low",
        distanceMeters,
        durationSeconds,
        provider: "haversine"
      };
    }
  };
}

export function createTomTomRoutingProvider({
  apiKey,
  baseUrl = "https://api.tomtom.com/routing/1",
  fetchImpl = fetch,
  timeoutMs = 8_000
}: TomTomRoutingProviderConfig): RouteGeometryProvider {
  const cache = new Map<string, Promise<TomTomRouteResult>>();

  function requestRoute(
    from: GeoPoint,
    to: GeoPoint,
    options: RoutingOptions = {}
  ): Promise<TomTomRouteResult> {
    if (!apiKey.trim()) {
      return Promise.reject(
        new RoutingProviderError("provider_not_configured")
      );
    }

    assertCoordinate(from);
    assertCoordinate(to);

    if (haversineDistanceKm(from, to) < 0.001) {
      return Promise.resolve({
        estimate: {
          confidence: "high",
          distanceMeters: 0,
          durationSeconds: 0,
          noTrafficDurationSeconds: 0,
          provider: "tomtom",
          trafficDelaySeconds: 0
        },
        points: [from, to]
      });
    }

    const cacheKey = routeCacheKey(from, to, options.departureAt);
    const cached = cache.get(cacheKey);

    if (cached) {
      return cached;
    }

    const request: Promise<TomTomRouteResult> = (async () => {
      const coordinates = `${from.latitude},${from.longitude}:${to.latitude},${to.longitude}`;
      const url = new URL(
        `${baseUrl.replace(/\/$/, "")}/calculateRoute/${coordinates}/json`
      );
      url.searchParams.set("key", apiKey);
      url.searchParams.set("traffic", "true");
      url.searchParams.set("travelMode", "car");
      url.searchParams.set("routeType", "fastest");
      url.searchParams.set("routeRepresentation", "polyline");
      url.searchParams.set("computeTravelTimeFor", "all");
      url.searchParams.set("departAt", tomTomDepartureAt(options.departureAt));

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), timeoutMs);

      try {
        const response = await fetchImpl(url, {
          headers: { Accept: "application/json" },
          signal: controller.signal
        });

        if (response.status === 429) {
          throw new RoutingProviderError("routing_rate_limited");
        }

        if (!response.ok) {
          throw new RoutingProviderError("routing_unavailable");
        }

        const payload = (await response.json()) as TomTomRouteResponse;
        const route = payload.routes?.[0];
        const summary = route?.summary;
        const distanceMeters = summary?.lengthInMeters;
        const durationSeconds = summary?.travelTimeInSeconds;

        if (
          !route ||
          !Number.isFinite(distanceMeters) ||
          !Number.isFinite(durationSeconds) ||
          (distanceMeters ?? -1) < 0 ||
          (durationSeconds ?? 0) <= 0
        ) {
          throw new RoutingProviderError("routing_invalid_response");
        }

        return {
          estimate: {
            confidence: "high",
            distanceMeters: Math.round(distanceMeters as number),
            durationSeconds: Math.ceil(durationSeconds as number),
            noTrafficDurationSeconds: Number.isFinite(
              summary?.noTrafficTravelTimeInSeconds
            )
              ? Math.ceil(summary?.noTrafficTravelTimeInSeconds as number)
              : undefined,
            provider: "tomtom",
            trafficDelaySeconds: Number.isFinite(summary?.trafficDelayInSeconds)
              ? Math.max(0, Math.ceil(summary?.trafficDelayInSeconds as number))
              : undefined
          },
          points: normalizeTomTomPoints(route)
        };
      } catch (error) {
        if (error instanceof RoutingProviderError) {
          throw error;
        }

        throw new RoutingProviderError("routing_unavailable", {
          cause: error
        });
      } finally {
        clearTimeout(timeout);
      }
    })();

    cache.set(cacheKey, request);
    request.catch(() => cache.delete(cacheKey));
    return request;
  }

  return {
    name: "tomtom",
    async estimateTravelTime(
      from: GeoPoint,
      to: GeoPoint,
      options: RoutingOptions = {}
    ): Promise<TravelEstimate> {
      const route = await requestRoute(from, to, options);
      return route.estimate;
    },
    async getRouteGeometry(from, to, options = {}) {
      const route = await requestRoute(from, to, options);

      if (route.points.length < 2) {
        throw new RoutingProviderError("routing_invalid_response");
      }

      return {
        ...route.estimate,
        points: route.points
      };
    }
  };
}

export function createFallbackRoutingProvider({
  fallback,
  primary
}: FallbackRoutingProviderConfig): RoutingProvider {
  return {
    name: primary.name,
    async estimateTravelTime(from, to, options) {
      try {
        return await primary.estimateTravelTime(from, to, options);
      } catch (error) {
        const estimate = await fallback.estimateTravelTime(from, to, options);

        return {
          ...estimate,
          fallbackReason:
            error instanceof RoutingProviderError
              ? error.code
              : "routing_unavailable"
        };
      }
    }
  };
}

export function travelMinutes(estimate: TravelEstimate): number {
  return Math.ceil(estimate.durationSeconds / 60);
}
