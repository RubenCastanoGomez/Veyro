import { getServerEnv } from "@/config/env";
import {
  getActiveEventIdFromCookie,
  getEventAccessForUser
} from "@/features/event-context/server";
import { privateJsonResponse } from "@/lib/security/private-response";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { GoogleGeocodingProvider } from "./google";
import { NominatimGeocodingProvider } from "./nominatim";
import { PhotonGeocodingProvider } from "./photon";
import { GeocodingError, type GeocodingProvider } from "./types";

let providerCache: { key: string; provider: GeocodingProvider } | null = null;

export function getGeocodingProvider(): GeocodingProvider {
  const env = getServerEnv();

  const cacheKey = [
    env.GEOCODING_PROVIDER,
    env.GEOCODING_API_KEY,
    env.GEOCODING_NOMINATIM_URL,
    env.GEOCODING_USER_AGENT,
    env.GEOCODING_CONTACT_EMAIL
  ].join(":");

  if (providerCache?.key === cacheKey) {
    return providerCache.provider;
  }

  if (env.GEOCODING_PROVIDER === "photon") {
    const provider = new PhotonGeocodingProvider();
    providerCache = { key: cacheKey, provider };
    return provider;
  }

  if (env.GEOCODING_PROVIDER === "nominatim") {
    if (!env.GEOCODING_NOMINATIM_URL) {
      throw new GeocodingError(
        "geocoding_misconfigured",
        "A self-hosted Nominatim URL is required for address autocomplete.",
        503
      );
    }

    const provider = new NominatimGeocodingProvider({
      baseUrl: env.GEOCODING_NOMINATIM_URL,
      contactEmail: env.GEOCODING_CONTACT_EMAIL || undefined,
      referer: env.APP_BASE_URL ?? env.NEXT_PUBLIC_APP_URL,
      userAgent: env.GEOCODING_USER_AGENT
    });
    providerCache = { key: cacheKey, provider };
    return provider;
  }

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

  const provider = new GoogleGeocodingProvider(env.GEOCODING_API_KEY);
  providerCache = { key: cacheKey, provider };
  return provider;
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
    limit: 25,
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
    return privateJsonResponse(
      {
        code: error.code,
        message: error.code
      },
      {
        headers: error.status === 429 ? { "Retry-After": "60" } : undefined,
        status: error.status
      }
    );
  }

  return privateJsonResponse(
    {
      code: "geocoding_unavailable",
      message: "geocoding_unavailable"
    },
    { status: 503 }
  );
}
