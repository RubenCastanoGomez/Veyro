import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";

import { safeRedirectPath } from "@/lib/security/tokens";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const supportedOtpTypes = new Set([
  "email",
  "email_change",
  "invite",
  "magiclink",
  "recovery",
  "signup"
]);

function redirectWithCallbackError(request: NextRequest, reason: string) {
  if (process.env.NODE_ENV !== "production") {
    const searchParams = request.nextUrl.searchParams;

    console.warn("[auth/callback] unable to complete auth callback", {
      hasCode: Boolean(searchParams.get("code")),
      hasTokenHash: Boolean(searchParams.get("token_hash")),
      reason,
      type: searchParams.get("type") ?? null
    });
  }

  return NextResponse.redirect(new URL("/login?error=callback", request.url));
}

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const tokenHash = request.nextUrl.searchParams.get("token_hash");
  const type = request.nextUrl.searchParams.get("type");
  const next = safeRedirectPath(request.nextUrl.searchParams.get("next"));

  if (
    request.nextUrl.searchParams.get("error") ||
    request.nextUrl.searchParams.get("error_code")
  ) {
    return redirectWithCallbackError(request, "provider_error");
  }

  const supabase = await createSupabaseServerClient();

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (error) {
      return redirectWithCallbackError(request, "code_exchange_failed");
    }

    return NextResponse.redirect(new URL(next ?? "/select-event", request.url));
  }

  if (tokenHash && type && supportedOtpTypes.has(type)) {
    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: type as EmailOtpType
    });

    if (error) {
      return redirectWithCallbackError(request, "otp_verification_failed");
    }

    return NextResponse.redirect(new URL(next ?? "/select-event", request.url));
  }

  return redirectWithCallbackError(request, "missing_code_or_token_hash");
}
