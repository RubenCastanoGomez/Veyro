import { type NextRequest } from "next/server";

import {
  getLiveDriverRoute,
  liveRouteErrorResponse
} from "@/features/operations/live-route-server";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const route = await getLiveDriverRoute({
      driverId: searchParams.get("driverId"),
      transferId: searchParams.get("transferId")
    });

    return Response.json({ route });
  } catch (error) {
    return liveRouteErrorResponse(error);
  }
}
