import type { NextRequest } from "next/server";
import { getCoordinatorDrivers } from "@/features/mobile/coordinator-server";
import {
  getMobileCorrelationId,
  mobileErrorResponse,
  mobileJsonResponse,
  requireMobileEventRole
} from "@/lib/mobile/server";

export async function GET(request: NextRequest) {
  const correlationId = getMobileCorrelationId(request);
  try {
    const eventId = new URL(request.url).searchParams.get("eventId") ?? "";
    const actor = await requireMobileEventRole(request, eventId, "coordinator");
    return mobileJsonResponse(
      await getCoordinatorDrivers({ admin: actor.admin, eventId }),
      correlationId
    );
  } catch (error) {
    return mobileErrorResponse(error, correlationId);
  }
}
