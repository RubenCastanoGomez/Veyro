import type { NextRequest } from "next/server";
import { z } from "zod";

import { cancelClientTransfer } from "@/features/mobile/client-server";
import {
  getMobileCorrelationId,
  mobileErrorResponse,
  mobileJsonResponse,
  parseMobileResourceId,
  requireMobileEventRole
} from "@/lib/mobile/server";

const bodySchema = z.object({
  eventId: z.string().uuid(),
  expectedUpdatedAt: z.string().datetime({ offset: true })
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ transferId: string }> }
) {
  const correlationId = getMobileCorrelationId(request);
  try {
    const body = bodySchema.parse(await request.json());
    const actor = await requireMobileEventRole(request, body.eventId, "client");
    const transferId = parseMobileResourceId((await context.params).transferId);
    return mobileJsonResponse(
      await cancelClientTransfer({
        admin: actor.admin,
        eventId: body.eventId,
        expectedUpdatedAt: body.expectedUpdatedAt,
        transferId,
        userId: actor.user.id
      }),
      correlationId
    );
  } catch (error) {
    return mobileErrorResponse(error, correlationId);
  }
}
