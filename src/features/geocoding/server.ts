import { getServerEnv } from "@/config/env";
import {
  getActiveEventIdFromCookie,
  getEventAccessForUser
} from "@/features/event-context/server";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { GoogleGeocodingProvider } from "./google";
import { GeocodingError, type GeocodingProvider } from "./types";

export function getGeocodingProvider(): GeocodingProvider {
  const env = getServerEnv();

  if (env.GEOCODING_PROVIDER !== "google") {
    throw new GeocodingError(
      "geocoding_misconfigured",
      "Geocoding is not configured.",
      503
    );
  }

  if (!env.GEOCODING_API_KEY) {
    throw new GeocodingError(
      "geocoding_misconfigured",
      "The geocoding API key is missing.",
      503
    );
  }

  return new GoogleGeocodingProvider(env.GEOCODING_API_KEY);
}

export async function requireCoordinatorGeocodingAccess() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();

  if (!user) {
    throw new GeocodingError(
      "invalid_request",
      "Authentication is required.",
      401
    );
  }

  const eventId = await getActiveEventIdFromCookie();

  if (!eventId) {
    throw new GeocodingError(
      "invalid_request",
      "An active event is required.",
      403
    );
  }

  const access = await getEventAccessForUser(user.id, eventId);

  if (access?.role !== "coordinator") {
    throw new GeocodingError(
      "invalid_request",
      "Coordinator access is required.",
      403
    );
  }

  const rateLimit = checkRateLimit({
    key: `geocoding:${eventId}:${user.id}`,
    limit: 40,
    windowMs: 60_000
  });

  if (rateLimit.limited) {
    throw new GeocodingError(
      "geocoding_rate_limited",
      "Too many geocoding requests.",
      429
    );
  }

  return {
    event: access.event,
    eventId,
    userId: user.id
  };
}

export function geocodingErrorResponse(error: unknown) {
  if (error instanceof GeocodingError) {
    return Response.json(
      {
        code: error.code,
        message: error.code
      },
      { status: error.status }
    );
  }

  return Response.json(
    {
      code: "geocoding_unavailable",
      message: "geocoding_unavailable"
    },
    { status: 503 }
  );
}
