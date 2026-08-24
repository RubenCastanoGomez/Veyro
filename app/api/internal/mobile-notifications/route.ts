import type { NextRequest } from "next/server";
import { randomUUID } from "node:crypto";

import { getServerEnv } from "@/config/env";
import { dispatchMobilePushBatch } from "@/features/notifications/mobile-push-dispatcher";
import { privateJsonResponse } from "@/lib/security/private-response";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const correlationId = randomUUID();
  const secret = getServerEnv().CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== "Bearer " + secret) {
    return privateJsonResponse(
      { error: "unauthorized" },
      { headers: { "X-Correlation-Id": correlationId }, status: 401 }
    );
  }
  const result = await dispatchMobilePushBatch();
  return privateJsonResponse(
    { ok: true, ...result },
    { headers: { "X-Correlation-Id": correlationId } }
  );
}

export const POST = GET;
