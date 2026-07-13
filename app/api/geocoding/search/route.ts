import { type NextRequest } from "next/server";

import {
  geocodingErrorResponse,
  getGeocodingProvider,
  requireCoordinatorGeocodingAccess
} from "@/features/geocoding/server";
import { parseGeocodingSearchParams } from "@/features/geocoding/request";
import { GeocodingError } from "@/features/geocoding/types";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    await requireCoordinatorGeocodingAccess();

    const { searchParams } = new URL(request.url);
    const input = parseGeocodingSearchParams(searchParams);
    const provider = getGeocodingProvider();
    const results = await provider.searchAddresses(input);

    return Response.json({ results });
  } catch (error) {
    if (error instanceof GeocodingError && error.code === "address_not_found") {
      return Response.json({ results: [] });
    }

    return geocodingErrorResponse(error);
  }
}
