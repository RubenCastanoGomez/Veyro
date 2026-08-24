import type { NextRequest } from "next/server";
import { z } from "zod";
import { getCoordinatorIncidents } from "@/features/mobile/coordinator-server";
import {
  getMobileCorrelationId,
  mobileErrorResponse,
  mobileJsonResponse,
  requireMobileEventRole
} from "@/lib/mobile/server";

export async function GET(request: NextRequest) {
  const correlationId = getMobileCorrelationId(request);
  try {
    const search = new URL(request.url).searchParams;
    const eventId = search.get("eventId") ?? "";
    const mode = z
      .enum(["open", "recent", "under_review"])
      .parse(search.get("mode") ?? "open");
    const actor = await requireMobileEventRole(request, eventId, "coordinator");
    return mobileJsonResponse(
      await getCoordinatorIncidents({
        admin: actor.admin,
        cursor: search.get("cursor"),
        eventId,
        mode
      }),
      correlationId
    );
  } catch (error) {
    return mobileErrorResponse(error, correlationId);
  }
}
