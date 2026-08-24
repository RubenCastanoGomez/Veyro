import type { NextRequest } from "next/server";
import { z } from "zod";
import { rejectCoordinatorTransfer } from "@/features/mobile/coordinator-server";
import {
  getMobileCorrelationId,
  mobileErrorResponse,
  mobileJsonResponse,
  parseMobileResourceId,
  requireMobileEventRole
} from "@/lib/mobile/server";

const schema = z.object({
  eventId: z.string().uuid(),
  expectedUpdatedAt: z.string().datetime({ offset: true }),
  note: z.string().trim().min(3).max(1000),
  reason: z.enum([
    "no_available_driver",
    "no_vehicle_capacity",
    "cannot_reach_pickup_in_time",
    "invalid_route_details",
    "operational_conflict",
    "other"
  ])
});
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ transferId: string }> }
) {
  const correlationId = getMobileCorrelationId(request);
  try {
    const body = schema.parse(await request.json());
    const actor = await requireMobileEventRole(
      request,
      body.eventId,
      "coordinator"
    );
    const transferId = parseMobileResourceId((await context.params).transferId);
    return mobileJsonResponse(
      await rejectCoordinatorTransfer({
        admin: actor.admin,
        client: actor.client,
        eventId: body.eventId,
        request: body,
        transferId
      }),
      correlationId
    );
  } catch (error) {
    return mobileErrorResponse(error, correlationId);
  }
}
