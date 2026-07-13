import { type NextRequest } from "next/server";

import {
  geocodingErrorResponse,
  getGeocodingProvider,
  requireCoordinatorGeocodingAccess
} from "@/features/geocoding/server";
import { parseReverseGeocodingParams } from "@/features/geocoding/request";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    await requireCoordinatorGeocodingAccess();

    const { searchParams } = new URL(request.url);
    const input = parseReverseGeocodingParams(searchParams);
    const provider = getGeocodingProvider();
    const result = await provider.reverseGeocode(input);

    return Response.json({ result });
  } catch (error) {
    return geocodingErrorResponse(error);
  }
}
