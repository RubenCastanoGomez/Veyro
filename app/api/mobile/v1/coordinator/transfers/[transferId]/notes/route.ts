import type { NextRequest } from "next/server";
import { z } from "zod";
import { updateCoordinatorNotes } from "@/features/mobile/coordinator-server";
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
  notes: z.string().max(2000).nullable()
});
export async function PATCH(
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
      await updateCoordinatorNotes({
        admin: actor.admin,
        eventId: body.eventId,
        expectedUpdatedAt: body.expectedUpdatedAt,
        notes: body.notes,
        transferId,
        userId: actor.user.id
      }),
      correlationId
    );
  } catch (error) {
    return mobileErrorResponse(error, correlationId);
  }
}
