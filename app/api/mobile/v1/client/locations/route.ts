import type { NextRequest } from "next/server";

import { getClientLocations } from "@/features/mobile/client-server";
import {
  getMobileCorrelationId,
  mobileErrorResponse,
  mobileJsonResponse,
  requireMobileEventRole
} from "@/lib/mobile/server";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const correlationId = getMobileCorrelationId(request);
  try {
    const eventId = new URL(request.url).searchParams.get("eventId") ?? "";
    const context = await requireMobileEventRole(request, eventId, "client");
    return mobileJsonResponse(
      await getClientLocations({ admin: context.admin, eventId }),
      correlationId
    );
  } catch (error) {
    return mobileErrorResponse(error, correlationId);
  }
}
