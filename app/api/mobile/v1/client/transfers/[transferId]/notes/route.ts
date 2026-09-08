import type { NextRequest } from "next/server";
import { z } from "zod";

import { updateClientTransferNotes } from "@/features/mobile/client-server";
import {
  getMobileCorrelationId,
  getRequiredIdempotencyKey,
  mobileErrorResponse,
  mobileJsonResponse,
  parseMobileResourceId,
  requireMobileEventRole
} from "@/lib/mobile/server";

const bodySchema = z.object({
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
    const body = bodySchema.parse(await request.json());
    const actor = await requireMobileEventRole(request, body.eventId, "client");
    const transferId = parseMobileResourceId((await context.params).transferId);
    return mobileJsonResponse(
      await updateClientTransferNotes({
        admin: actor.admin,
        eventId: body.eventId,
        expectedUpdatedAt: body.expectedUpdatedAt,
        idempotencyKey: getRequiredIdempotencyKey(request),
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
