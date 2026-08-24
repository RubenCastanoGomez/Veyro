import type { NextRequest } from "next/server";
import { z } from "zod";
import { retryCoordinatorAssignment } from "@/features/mobile/coordinator-server";
import {
  getMobileCorrelationId,
  mobileErrorResponse,
  mobileJsonResponse,
  parseMobileResourceId,
  requireMobileEventRole
} from "@/lib/mobile/server";

const schema = z.object({ eventId: z.string().uuid() });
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
      await retryCoordinatorAssignment({
        eventId: body.eventId,
        transferId,
        userId: actor.user.id
      }),
      correlationId
    );
  } catch (error) {
    return mobileErrorResponse(error, correlationId);
  }
}
