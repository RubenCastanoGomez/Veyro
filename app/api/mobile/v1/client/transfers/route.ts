import type { NextRequest } from "next/server";
import { z } from "zod";

import type { ClientCreateTransferRequest } from "@veyro/api-contracts";

import {
  createClientTransfer,
  getClientTransfers
} from "@/features/mobile/client-server";
import {
  getMobileCorrelationId,
  getRequiredIdempotencyKey,
  mobileErrorResponse,
  mobileJsonResponse,
  MobileServerError,
  requireMobileEventRole
} from "@/lib/mobile/server";
import { checkRateLimit } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

const querySchema = z.object({
  cursor: z.string().nullable(),
  eventId: z.string().uuid(),
  mode: z.enum(["active", "history", "upcoming"])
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
    const context = await requireMobileEventRole(
      request,
      query.eventId,
      "client"
    );
    return mobileJsonResponse(
      await getClientTransfers({
        admin: context.admin,
        cursor: query.cursor,
        eventId: query.eventId,
        mode: query.mode,
        userId: context.user.id
      }),
      correlationId
    );
  } catch (error) {
    return mobileErrorResponse(error, correlationId);
  }
}

export async function POST(request: NextRequest) {
  const correlationId = getMobileCorrelationId(request);
  try {
    const body = (await request.json()) as ClientCreateTransferRequest;
    const context = await requireMobileEventRole(
      request,
      body.eventId,
      "client"
    );
    const limited = checkRateLimit({
      key: `mobile-client-create:${body.eventId}:${context.user.id}`,
      limit: 10,
      windowMs: 10 * 60_000
    });
    if (limited.limited) throw new MobileServerError("rate_limited", 429);
    const response = await createClientTransfer({
      admin: context.admin,
      eventId: body.eventId,
      idempotencyKey: getRequiredIdempotencyKey(request),
      request: body,
      userId: context.user.id
    });
    return mobileJsonResponse(
      response,
      correlationId,
      response.created ? 201 : 200
    );
  } catch (error) {
    return mobileErrorResponse(error, correlationId);
  }
}
