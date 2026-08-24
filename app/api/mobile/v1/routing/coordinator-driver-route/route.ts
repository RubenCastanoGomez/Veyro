import type { NextRequest } from "next/server";
import { z } from "zod";

import { getServerEnv } from "@/config/env";
import { getLiveRouteStage } from "@/features/operations/live-route-shared";
import { getConfiguredRouting } from "@/features/operations/routing-provider-server";
import { createTomTomRoutingProvider } from "@/lib/assignment-engine";
import {
  getMobileCorrelationId,
  mobileErrorResponse,
  mobileJsonResponse,
  MobileServerError,
  requireMobileEventRole
} from "@/lib/mobile/server";
import { checkRateLimit } from "@/lib/security/rate-limit";

const schema = z.object({
  driverId: z.string().uuid(),
  eventId: z.string().uuid()
});
const cache = new Map<string, { expiresAt: number; value: unknown }>();

export async function GET(request: NextRequest) {
  const correlationId = getMobileCorrelationId(request);
  try {
    const parsed = schema.parse(
      Object.fromEntries(new URL(request.url).searchParams)
    );
    const actor = await requireMobileEventRole(
      request,
      parsed.eventId,
      "coordinator"
    );
    const limited = checkRateLimit({
      key: `mobile-coordinator-route:${parsed.eventId}:${actor.user.id}`,
      limit: 30,
      windowMs: 60_000
    });
    if (limited.limited) throw new MobileServerError("rate_limited", 429);
    const cached = cache.get(`${parsed.eventId}:${parsed.driverId}`);
    if (cached && cached.expiresAt > Date.now())
      return mobileJsonResponse(cached.value, correlationId);
    const [shiftResult, locationResult, transferResult] = await Promise.all([
      actor.admin
        .from("driver_shifts")
        .select("id")
        .eq("event_id", parsed.eventId)
        .eq("driver_id", parsed.driverId)
        .eq("status", "active")
        .maybeSingle(),
      actor.admin
        .from("driver_locations")
        .select("latitude,longitude,recorded_at")
        .eq("event_id", parsed.eventId)
        .eq("driver_id", parsed.driverId)
        .maybeSingle(),
      actor.admin
        .from("transfers")
        .select(
          "id,status,origin_location_id,destination_location_id,requested_pickup_at"
        )
        .eq("event_id", parsed.eventId)
        .eq("assigned_driver_id", parsed.driverId)
        .in("status", [
          "assigned",
          "confirmed",
          "driver_en_route",
          "driver_arrived",
          "passenger_on_board",
          "in_progress"
        ])
        .order("requested_pickup_at")
        .limit(1)
        .maybeSingle()
    ]);
    if (!shiftResult.data || !locationResult.data || !transferResult.data)
      throw new MobileServerError("not_found", 404);
    const stage = getLiveRouteStage(transferResult.data.status);
    if (!stage) throw new MobileServerError("not_found", 404);
    const targetId =
      stage === "to_pickup"
        ? transferResult.data.origin_location_id
        : transferResult.data.destination_location_id;
    const target = await actor.admin
      .from("event_locations")
      .select("latitude,longitude")
      .eq("event_id", parsed.eventId)
      .eq("id", targetId)
      .maybeSingle();
    if (!target.data) throw new MobileServerError("not_found", 404);
    const origin = {
      latitude: Number(locationResult.data.latitude),
      longitude: Number(locationResult.data.longitude)
    };
    const destination = {
      latitude: Number(target.data.latitude),
      longitude: Number(target.data.longitude)
    };
    const env = getServerEnv();
    let route;
    try {
      if (!env.TOMTOM_ROUTING_API_KEY)
        throw new Error("provider_not_configured");
      route = await createTomTomRoutingProvider({
        apiKey: env.TOMTOM_ROUTING_API_KEY,
        baseUrl: env.TOMTOM_ROUTING_API_URL || undefined,
        timeoutMs: 8_000
      }).getRouteGeometry(origin, destination);
    } catch {
      const estimate = await getConfiguredRouting().provider.estimateTravelTime(
        origin,
        destination
      );
      route = { ...estimate, points: [] };
    }
    const value = {
      route: {
        distanceMeters: route.distanceMeters,
        durationSeconds: route.durationSeconds,
        estimatedArrivalAt: new Date(
          Date.now() + route.durationSeconds * 1000
        ).toISOString(),
        geometry: route.points,
        provider: route.provider,
        trafficDelaySeconds: route.trafficDelaySeconds,
        transferId: transferResult.data.id
      }
    };
    cache.set(`${parsed.eventId}:${parsed.driverId}`, {
      expiresAt: Date.now() + 30_000,
      value
    });
    return mobileJsonResponse(value, correlationId);
  } catch (error) {
    return mobileErrorResponse(error, correlationId);
  }
}
