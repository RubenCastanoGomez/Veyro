import type { NextRequest } from "next/server";
import { z } from "zod";
import {
  getCoordinatorIncident,
  updateCoordinatorIncident
} from "@/features/mobile/coordinator-server";
import {
  getMobileCorrelationId,
  mobileErrorResponse,
  mobileJsonResponse,
  parseMobileResourceId,
  requireMobileEventRole
} from "@/lib/mobile/server";

const schema = z.object({
  eventId: z.string().uuid(),
  status: z.enum(["under_review", "resolved", "dismissed"])
});
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ incidentId: string }> }
) {
  const correlationId = getMobileCorrelationId(request);
  try {
    const eventId = z
      .string()
      .uuid()
      .parse(new URL(request.url).searchParams.get("eventId"));
    const actor = await requireMobileEventRole(request, eventId, "coordinator");
    const incidentId = parseMobileResourceId((await context.params).incidentId);
    return mobileJsonResponse(
      await getCoordinatorIncident({ admin: actor.admin, eventId, incidentId }),
      correlationId
    );
  } catch (error) {
    return mobileErrorResponse(error, correlationId);
  }
}
export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ incidentId: string }> }
) {
  const correlationId = getMobileCorrelationId(request);
  try {
    const body = schema.parse(await request.json());
    const actor = await requireMobileEventRole(
      request,
      body.eventId,
      "coordinator"
    );
    const incidentId = parseMobileResourceId((await context.params).incidentId);
    return mobileJsonResponse(
      await updateCoordinatorIncident({
        admin: actor.admin,
        eventId: body.eventId,
        incidentId,
        status: body.status,
        userId: actor.user.id
      }),
      correlationId
    );
  } catch (error) {
    return mobileErrorResponse(error, correlationId);
  }
}
