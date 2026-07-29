import { type NextRequest } from "next/server";

import {
  getLiveDriverRoute,
  liveRouteErrorResponse
} from "@/features/operations/live-route-server";
import { privateJsonResponse } from "@/lib/security/private-response";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const route = await getLiveDriverRoute({
      driverId: searchParams.get("driverId"),
      transferId: searchParams.get("transferId")
    });

    return privateJsonResponse({ route });
  } catch (error) {
    return liveRouteErrorResponse(error);
  }
}
