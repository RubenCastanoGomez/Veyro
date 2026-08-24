import type { NextRequest } from "next/server";
import { getCoordinatorTransfer } from "@/features/mobile/coordinator-server";
import {
  getMobileCorrelationId,
  mobileErrorResponse,
  mobileJsonResponse,
  parseMobileResourceId,
  requireMobileEventRole
} from "@/lib/mobile/server";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ transferId: string }> }
) {
  const correlationId = getMobileCorrelationId(request);
  try {
    const eventId = new URL(request.url).searchParams.get("eventId") ?? "";
    const actor = await requireMobileEventRole(request, eventId, "coordinator");
    const transferId = parseMobileResourceId((await context.params).transferId);
    return mobileJsonResponse(
      await getCoordinatorTransfer({ admin: actor.admin, eventId, transferId }),
      correlationId
    );
  } catch (error) {
    return mobileErrorResponse(error, correlationId);
  }
}
