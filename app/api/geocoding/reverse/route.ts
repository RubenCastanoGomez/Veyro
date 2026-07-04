import { type NextRequest } from "next/server";

import {
  geocodingErrorResponse,
  getGeocodingProvider,
  requireCoordinatorGeocodingAccess
} from "@/features/geocoding/server";
import { GeocodingError } from "@/features/geocoding/types";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    await requireCoordinatorGeocodingAccess();

    const { searchParams } = new URL(request.url);
    const latitude = Number(searchParams.get("latitude"));
    const longitude = Number(searchParams.get("longitude"));
    const locale = searchParams.get("locale")?.trim() || undefined;

    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      throw new GeocodingError(
        "invalid_coordinates",
        "The coordinates are invalid.",
        400
      );
    }

    const provider = getGeocodingProvider();
    const result = await provider.reverseGeocode({
      language: locale,
      latitude,
      longitude
    });

    return Response.json({ result });
  } catch (error) {
    return geocodingErrorResponse(error);
  }
}
