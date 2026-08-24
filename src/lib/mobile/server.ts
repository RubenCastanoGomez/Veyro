import "server-only";

import { randomUUID } from "node:crypto";

import type { NextRequest } from "next/server";
import { z } from "zod";

import type { AppRole } from "@veyro/domain";

import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createMobileRouteClient } from "@/lib/supabase/mobile-route";
import { privateJsonResponse } from "@/lib/security/private-response";

export class MobileServerError extends Error {
  constructor(
    readonly code:
      | "conflict"
      | "forbidden"
      | "internal"
      | "not_found"
      | "rate_limited"
      | "unauthorized"
      | "validation_failed",
    readonly status: number
  ) {
    super(code);
    this.name = "MobileServerError";
  }
}

export function getMobileCorrelationId(request: NextRequest) {
  const value = request.headers.get("x-correlation-id");
  return z.string().uuid().safeParse(value).success
    ? (value as string)
    : randomUUID();
}

export function mobileErrorResponse(error: unknown, correlationId: string) {
  const normalized =
    error instanceof MobileServerError
      ? error
      : new MobileServerError("internal", 500);

  return privateJsonResponse(
    {
      error: {
        code: normalized.code,
        correlationId,
        messageKey: `mobile.errors.${normalized.code}`,
        retryable: normalized.status >= 500
      }
    },
    {
      headers: { "X-Correlation-Id": correlationId },
      status: normalized.status
    }
  );
}

export function mobileJsonResponse(
  body: unknown,
  correlationId: string,
  status = 200
) {
  return privateJsonResponse(body, {
    headers: { "X-Correlation-Id": correlationId },
    status
  });
}

export async function requireMobileEventRole(
  request: NextRequest,
  eventId: string,
  role: AppRole
) {
  if (!z.string().uuid().safeParse(eventId).success) {
    throw new MobileServerError("validation_failed", 400);
  }

  const client = createMobileRouteClient(request);
  if (!client) throw new MobileServerError("unauthorized", 401);

  const { data: userData, error: userError } = await client.auth.getUser();
  if (userError || !userData.user) {
    throw new MobileServerError("unauthorized", 401);
  }

  const { data: membership, error: membershipError } = await client
    .from("event_memberships")
    .select("event_id,role,status")
    .eq("event_id", eventId)
    .eq("user_id", userData.user.id)
    .eq("role", role)
    .eq("status", "active")
    .maybeSingle();

  if (membershipError || !membership) {
    throw new MobileServerError("forbidden", 403);
  }

  return {
    admin: createSupabaseAdminClient(),
    client,
    eventId,
    user: userData.user
  };
}

export function getRequiredIdempotencyKey(request: NextRequest) {
  const value = request.headers.get("idempotency-key");
  if (!z.string().uuid().safeParse(value).success) {
    throw new MobileServerError("validation_failed", 400);
  }
  return value as string;
}

export function parseMobileResourceId(value: string) {
  const parsed = z.string().uuid().safeParse(value);
  if (!parsed.success) {
    throw new MobileServerError("validation_failed", 400);
  }
  return parsed.data;
}
