import { type NextRequest } from "next/server";

import {
  geocodingErrorResponse,
  getGeocodingProvider,
  requireCoordinatorGeocodingAccess
} from "@/features/geocoding/server";
import { GeocodingError } from "@/features/geocoding/types";

export const dynamic = "force-dynamic";

function readNumber(value: string | null) {
  if (!value) {
    return null;
  }

  const number = Number(value);

  return Number.isFinite(number) ? number : null;
}

export async function GET(request: NextRequest) {
  try {
    await requireCoordinatorGeocodingAccess();

    const { searchParams } = new URL(request.url);
    const query = searchParams.get("query")?.trim() ?? "";
    const locale = searchParams.get("locale")?.trim() || undefined;
    const rawLimit = Number(searchParams.get("limit") ?? 6);
    const limit = Math.max(
      1,
      Math.min(8, Number.isFinite(rawLimit) ? rawLimit : 6)
    );

    if (query.length < 3) {
      throw new GeocodingError(
        "invalid_request",
        "The address query is too short.",
        400
      );
    }

    if (query.length > 180) {
      throw new GeocodingError(
        "invalid_request",
        "The address query is too long.",
        400
      );
    }

    const latitude = readNumber(searchParams.get("latitude"));
    const longitude = readNumber(searchParams.get("longitude"));
    const proximity =
      latitude !== null &&
      longitude !== null &&
      latitude >= -90 &&
      latitude <= 90 &&
      longitude >= -180 &&
      longitude <= 180
        ? { latitude, longitude }
        : undefined;

    const provider = getGeocodingProvider();
    const results = await provider.searchAddresses({
      language: locale,
      limit,
      proximity,
      query
    });

    return Response.json({ results });
  } catch (error) {
    return geocodingErrorResponse(error);
  }
}
