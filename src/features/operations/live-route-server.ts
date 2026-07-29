import "server-only";

import { z } from "zod";

import { getServerEnv } from "@/config/env";
import {
  getActiveEventIdFromCookie,
  getEventAccessForUser
} from "@/features/event-context/server";
import {
  createTomTomRoutingProvider,
  hasValidCoordinates,
  RoutingProviderError,
  type GeoPoint,
  type RouteGeometryProvider
} from "@/lib/assignment-engine";
import { privateJsonResponse } from "@/lib/security/private-response";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import {
  getLiveRouteStage,
  liveRouteTransferStatuses,
  type LiveDriverRoute
} from "./live-route-shared";

const liveRouteRequestSchema = z
  .object({
    driverId: z.string().uuid(),
    transferId: z.string().uuid()
  })
  .strict();

type LiveRouteErrorCode =
  | "active_event_required"
  | "active_transfer_not_found"
  | "authentication_required"
  | "coordinator_access_required"
  | "driver_location_unavailable"
  | "driver_not_found"
  | "invalid_request"
  | "route_target_unavailable"
  | "routing_invalid_response"
  | "routing_not_configured"
  | "routing_rate_limited"
  | "routing_unavailable";

type CachedLiveRoute = {
  expiresAt: number;
  request: Promise<LiveDriverRoute>;
};

const liveRouteCache = new Map<string, CachedLiveRoute>();
const liveRouteCacheTtlMs = 30_000;
let providerCache: {
  apiKey: string;
  baseUrl: string;
  provider: RouteGeometryProvider;
} | null = null;

export class LiveRouteError extends Error {
  constructor(
    readonly code: LiveRouteErrorCode,
    readonly status: number
  ) {
    super(code);
    this.name = "LiveRouteError";
  }
}

function getLiveRouteProvider() {
  const env = getServerEnv();

  if (env.ROUTING_PROVIDER !== "tomtom" || !env.TOMTOM_ROUTING_API_KEY) {
    throw new LiveRouteError("routing_not_configured", 503);
  }

  const baseUrl =
    env.TOMTOM_ROUTING_API_URL || "https://api.tomtom.com/routing/1";

  if (
    providerCache?.apiKey === env.TOMTOM_ROUTING_API_KEY &&
    providerCache.baseUrl === baseUrl
  ) {
    return providerCache.provider;
  }

  const provider = createTomTomRoutingProvider({
    apiKey: env.TOMTOM_ROUTING_API_KEY,
    baseUrl
  });
  providerCache = {
    apiKey: env.TOMTOM_ROUTING_API_KEY,
    baseUrl,
    provider
  };
  return provider;
}

function routeCacheKey({
  driverId,
  eventId,
  from,
  status,
  target,
  transferId
}: {
  driverId: string;
  eventId: string;
  from: GeoPoint;
  status: string;
  target: GeoPoint;
  transferId: string;
}) {
  return [
    eventId,
    driverId,
    transferId,
    status,
    from.latitude.toFixed(4),
    from.longitude.toFixed(4),
    target.latitude.toFixed(5),
    target.longitude.toFixed(5)
  ].join(":");
}

function mapRoutingError(error: unknown): LiveRouteError {
  if (!(error instanceof RoutingProviderError)) {
    return new LiveRouteError("routing_unavailable", 503);
  }

  if (error.code === "provider_not_configured") {
    return new LiveRouteError("routing_not_configured", 503);
  }

  if (error.code === "routing_rate_limited") {
    return new LiveRouteError("routing_rate_limited", 429);
  }

  if (error.code === "routing_invalid_response") {
    return new LiveRouteError("routing_invalid_response", 502);
  }

  return new LiveRouteError("routing_unavailable", 503);
}

export async function getLiveDriverRoute(input: unknown) {
  const parsed = liveRouteRequestSchema.safeParse(input);

  if (!parsed.success) {
    throw new LiveRouteError("invalid_request", 400);
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();

  if (!user) {
    throw new LiveRouteError("authentication_required", 401);
  }

  const eventId = await getActiveEventIdFromCookie();

  if (!eventId) {
    throw new LiveRouteError("active_event_required", 403);
  }

  const access = await getEventAccessForUser(user.id, eventId);

  if (access?.role !== "coordinator") {
    throw new LiveRouteError("coordinator_access_required", 403);
  }

  const rateLimit = checkRateLimit({
    key: `live-route:${eventId}:${user.id}`,
    limit: 60,
    windowMs: 60_000
  });

  if (rateLimit.limited) {
    throw new LiveRouteError("routing_rate_limited", 429);
  }

  const { driverId, transferId } = parsed.data;
  const [driverResult, transferResult, currentLocationResult] =
    await Promise.all([
      supabase
        .from("drivers")
        .select("*")
        .eq("id", driverId)
        .eq("event_id", eventId)
        .maybeSingle(),
      supabase
        .from("transfers")
        .select("*")
        .eq("id", transferId)
        .eq("event_id", eventId)
        .eq("assigned_driver_id", driverId)
        .in("status", liveRouteTransferStatuses)
        .maybeSingle(),
      supabase
        .from("driver_locations")
        .select("*")
        .eq("driver_id", driverId)
        .eq("event_id", eventId)
        .maybeSingle()
    ]);
  const driver = driverResult.data;

  if (!driver) {
    throw new LiveRouteError("driver_not_found", 404);
  }

  const transfer = transferResult.data;

  if (!transfer) {
    throw new LiveRouteError("active_transfer_not_found", 404);
  }

  const stage = getLiveRouteStage(transfer.status);

  if (!stage) {
    throw new LiveRouteError("active_transfer_not_found", 404);
  }

  const targetLocationId =
    stage === "to_pickup"
      ? transfer.origin_location_id
      : transfer.destination_location_id;
  const { data: targetLocation } = await supabase
    .from("event_locations")
    .select("*")
    .eq("id", targetLocationId)
    .eq("event_id", eventId)
    .maybeSingle();
  const currentLocation = currentLocationResult.data;
  const from = currentLocation
    ? {
        latitude: Number(currentLocation.latitude),
        longitude: Number(currentLocation.longitude)
      }
    : driver.last_known_latitude !== null &&
        driver.last_known_longitude !== null
      ? {
          latitude: Number(driver.last_known_latitude),
          longitude: Number(driver.last_known_longitude)
        }
      : null;

  if (!hasValidCoordinates(from)) {
    throw new LiveRouteError("driver_location_unavailable", 422);
  }

  const target = targetLocation
    ? {
        latitude: Number(targetLocation.latitude),
        longitude: Number(targetLocation.longitude)
      }
    : null;

  if (!hasValidCoordinates(target)) {
    throw new LiveRouteError("route_target_unavailable", 422);
  }

  const cacheKey = routeCacheKey({
    driverId,
    eventId,
    from,
    status: transfer.status,
    target,
    transferId
  });
  const now = Date.now();

  for (const [key, entry] of liveRouteCache) {
    if (entry.expiresAt <= now) {
      liveRouteCache.delete(key);
    }
  }

  const cached = liveRouteCache.get(cacheKey);

  if (cached) {
    return cached.request;
  }

  const request = getLiveRouteProvider()
    .getRouteGeometry(from, target)
    .then<LiveDriverRoute>((route) => ({
      distanceMeters: route.distanceMeters,
      driverId,
      durationSeconds: route.durationSeconds,
      points: route.points,
      provider: route.provider,
      stage,
      trafficDelaySeconds: route.trafficDelaySeconds,
      transferId
    }))
    .catch((error) => {
      liveRouteCache.delete(cacheKey);
      throw mapRoutingError(error);
    });

  liveRouteCache.set(cacheKey, {
    expiresAt: now + liveRouteCacheTtlMs,
    request
  });

  return request;
}

export function liveRouteErrorResponse(error: unknown) {
  const liveRouteError =
    error instanceof LiveRouteError
      ? error
      : new LiveRouteError("routing_unavailable", 503);

  return privateJsonResponse(
    {
      code: liveRouteError.code,
      message: liveRouteError.code
    },
    {
      headers:
        liveRouteError.status === 429 ? { "Retry-After": "60" } : undefined,
      status: liveRouteError.status
    }
  );
}
