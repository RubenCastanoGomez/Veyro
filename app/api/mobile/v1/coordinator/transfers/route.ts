import type { NextRequest } from "next/server";
import { z } from "zod";
import { getCoordinatorTransfers } from "@/features/mobile/coordinator-server";
import {
  getMobileCorrelationId,
  mobileErrorResponse,
  mobileJsonResponse,
  requireMobileEventRole
} from "@/lib/mobile/server";

const querySchema = z.object({
  cursor: z.string().nullable(),
  eventId: z.string().uuid(),
  mode: z.enum(["active", "needs_attention", "pending", "recent"])
});
export async function GET(request: NextRequest) {
  const correlationId = getMobileCorrelationId(request);
  try {
    const search = new URL(request.url).searchParams;
    const query = querySchema.parse({
      cursor: search.get("cursor"),
      eventId: search.get("eventId"),
      mode: search.get("mode") ?? "active"
    });
    const actor = await requireMobileEventRole(
      request,
      query.eventId,
      "coordinator"
    );
    return mobileJsonResponse(
      await getCoordinatorTransfers({ admin: actor.admin, ...query }),
      correlationId
    );
  } catch (error) {
    return mobileErrorResponse(error, correlationId);
  }
}
