import type { NextRequest } from "next/server";

import { getClientTransfer } from "@/features/mobile/client-server";
import {
  getMobileCorrelationId,
  mobileErrorResponse,
  mobileJsonResponse,
  parseMobileResourceId,
  requireMobileEventRole
} from "@/lib/mobile/server";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ transferId: string }> }
) {
  const correlationId = getMobileCorrelationId(request);
  try {
    const eventId = new URL(request.url).searchParams.get("eventId") ?? "";
    const actor = await requireMobileEventRole(request, eventId, "client");
    const transferId = parseMobileResourceId((await context.params).transferId);
    return mobileJsonResponse(
      await getClientTransfer({
        admin: actor.admin,
        eventId,
        transferId,
        userId: actor.user.id
      }),
      correlationId
    );
  } catch (error) {
    return mobileErrorResponse(error, correlationId);
  }
}
