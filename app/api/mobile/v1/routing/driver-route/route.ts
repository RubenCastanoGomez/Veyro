import { type NextRequest } from "next/server";
import { randomUUID } from "node:crypto";
import { z } from "zod";

import { getServerEnv } from "@/config/env";
import { getLiveRouteStage } from "@/features/operations/live-route-shared";
import { getConfiguredRouting } from "@/features/operations/routing-provider-server";
import { createTomTomRoutingProvider } from "@/lib/assignment-engine";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { privateJsonResponse } from "@/lib/security/private-response";
import { createMobileRouteClient } from "@/lib/supabase/mobile-route";

export const dynamic = "force-dynamic";

const requestSchema = z.object({
  eventId: z.string().uuid(),
  transferId: z.string().uuid()
});

function responseHeaders(correlationId: string) {
  return { "X-Correlation-Id": correlationId };
}

function errorResponse(code: string, status: number, correlationId: string) {
  return privateJsonResponse(
    {
      error: {
        code,
        messageKey: "mobile.errors." + code,
        retryable: status >= 500
      }
    },
    { headers: responseHeaders(correlationId), status }
  );
}

export async function GET(request: NextRequest) {
  const requestedCorrelationId = request.headers.get("x-correlation-id");
  const correlationId = z.string().uuid().safeParse(requestedCorrelationId)
    .success
    ? (requestedCorrelationId as string)
    : randomUUID();
  const client = createMobileRouteClient(request);
  if (!client) return errorResponse("unauthorized", 401, correlationId);
  const parsed = requestSchema.safeParse(
    Object.fromEntries(new URL(request.url).searchParams)
  );
  if (!parsed.success)
    return errorResponse("validation_failed", 400, correlationId);

  const { data: userData, error: userError } = await client.auth.getUser();
  if (userError || !userData.user)
    return errorResponse("unauthorized", 401, correlationId);
  const limited = checkRateLimit({
    key: "mobile-route:" + userData.user.id,
    limit: 20,
    windowMs: 60_000
  });
  if (limited.limited) return errorResponse("rate_limited", 429, correlationId);

  const { data: driver } = await client
    .from("drivers")
    .select("id")
    .eq("event_id", parsed.data.eventId)
    .eq("user_id", userData.user.id)
    .maybeSingle();
  if (!driver) return errorResponse("forbidden", 403, correlationId);

  const { data: transfer } = await client
    .from("transfers")
    .select(
      "id, status, origin_location_id, destination_location_id, requested_pickup_at"
    )
    .eq("id", parsed.data.transferId)
    .eq("event_id", parsed.data.eventId)
    .eq("assigned_driver_id", driver.id)
    .maybeSingle();
  if (!transfer) return errorResponse("not_found", 404, correlationId);

  const stage = getLiveRouteStage(transfer.status);
  if (!stage) return errorResponse("routing_unavailable", 409, correlationId);
  const [{ data: location }, { data: target }] = await Promise.all([
    client
      .from("driver_locations")
      .select("latitude, longitude")
      .eq("event_id", parsed.data.eventId)
      .eq("driver_id", driver.id)
      .maybeSingle(),
    client
      .from("event_locations")
      .select("latitude, longitude")
      .eq("event_id", parsed.data.eventId)
      .eq(
        "id",
        stage === "to_pickup"
          ? transfer.origin_location_id
          : transfer.destination_location_id
      )
      .maybeSingle()
  ]);
  if (!location || !target)
    return errorResponse("routing_unavailable", 422, correlationId);

  const origin = { latitude: location.latitude, longitude: location.longitude };
  const destination = {
    latitude: target.latitude,
    longitude: target.longitude
  };
  const env = getServerEnv();
  try {
    if (!env.TOMTOM_ROUTING_API_KEY) throw new Error("provider_not_configured");
    const route = await createTomTomRoutingProvider({
      apiKey: env.TOMTOM_ROUTING_API_KEY,
      baseUrl: env.TOMTOM_ROUTING_API_URL || undefined,
      timeoutMs: 8_000
    }).getRouteGeometry(origin, destination);
    return privateJsonResponse(
      {
        route: {
          distanceMeters: route.distanceMeters,
          durationSeconds: route.durationSeconds,
          estimatedArrivalAt: new Date(
            Date.now() + route.durationSeconds * 1000
          ).toISOString(),
          geometry: route.points,
          provider: route.provider,
          trafficDelaySeconds: route.trafficDelaySeconds
        }
      },
      { headers: responseHeaders(correlationId) }
    );
  } catch {
    try {
      const estimate = await getConfiguredRouting().provider.estimateTravelTime(
        origin,
        destination
      );
      return privateJsonResponse(
        {
          route: {
            distanceMeters: estimate.distanceMeters,
            durationSeconds: estimate.durationSeconds,
            estimatedArrivalAt: new Date(
              Date.now() + estimate.durationSeconds * 1000
            ).toISOString(),
            // A Haversine estimate has no road geometry. Returning no line keeps
            // the UI from presenting a straight segment as a driven route.
            geometry: [],
            provider: estimate.provider,
            trafficDelaySeconds: estimate.trafficDelaySeconds
          }
        },
        { headers: responseHeaders(correlationId) }
      );
    } catch {
      return errorResponse("routing_unavailable", 503, correlationId);
    }
  }
}
