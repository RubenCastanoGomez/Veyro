import { NextResponse, type NextRequest } from "next/server";

import {
  authCallbackRedirectDestination,
  normalizeAuthCallbackOtpType
} from "@/features/auth/callback";
import { safeRedirectPath } from "@/lib/security/tokens";
import { createSupabaseRouteHandlerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

function redirectWithCallbackError(
  request: NextRequest,
  reason: string,
  next: string | null
) {
  if (process.env.NODE_ENV !== "production") {
    const searchParams = request.nextUrl.searchParams;

    console.warn("[auth/callback] unable to complete auth callback", {
      hasCode: Boolean(searchParams.get("code")),
      hasTokenHash: Boolean(searchParams.get("token_hash")),
      next,
      reason,
      type: searchParams.get("type") ?? null
    });
  }

  const loginUrl = new URL("/login", request.url);
  loginUrl.searchParams.set("error", reason);

  if (next) {
    loginUrl.searchParams.set("next", next);
  }

  return NextResponse.redirect(loginUrl);
}

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const tokenHash = request.nextUrl.searchParams.get("token_hash");
  const type = request.nextUrl.searchParams.get("type");
  const next = safeRedirectPath(request.nextUrl.searchParams.get("next"));
  const otpType = normalizeAuthCallbackOtpType(type);

  if (
    request.nextUrl.searchParams.get("error") ||
    request.nextUrl.searchParams.get("error_code")
  ) {
    return redirectWithCallbackError(request, "provider_error", next);
  }

  const routeClient = createSupabaseRouteHandlerClient(request);
  const { supabase } = routeClient;

  if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (error) {
      return redirectWithCallbackError(request, "code_exchange_failed", next);
    }

    const {
      data: { user },
      error: userError
    } = await supabase.auth.getUser();

    if (userError || (!data.session && !user)) {
      return redirectWithCallbackError(request, "missing_session", next);
    }

    return routeClient.applyCookies(
      NextResponse.redirect(
        new URL(authCallbackRedirectDestination({ next, type }), request.url)
      )
    );
  }

  if (tokenHash && otpType) {
    const { data, error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: otpType
    });

    if (error) {
      return redirectWithCallbackError(
        request,
        "otp_verification_failed",
        next
      );
    }

    const {
      data: { user },
      error: userError
    } = await supabase.auth.getUser();

    if (userError || (!data.session && !user)) {
      return redirectWithCallbackError(request, "missing_session", next);
    }

    return routeClient.applyCookies(
      NextResponse.redirect(
        new URL(
          authCallbackRedirectDestination({ next, type: otpType }),
          request.url
        )
      )
    );
  }

  return redirectWithCallbackError(request, "missing_code_or_token_hash", next);
}
