import type { EmailOtpType } from "@supabase/supabase-js";

const supportedOtpTypes = new Set([
  "email",
  "email_change",
  "email_change_current",
  "email_change_new",
  "invite",
  "magiclink",
  "recovery",
  "signup"
]);

export function normalizeAuthCallbackOtpType(
  type: string | null
): EmailOtpType | null {
  if (!type || !supportedOtpTypes.has(type)) {
    return null;
  }

  if (type === "email_change_current" || type === "email_change_new") {
    return "email_change";
  }

  return type as EmailOtpType;
}

export function authCallbackRedirectDestination({
  next,
  type
}: {
  next: string | null;
  type: string | null;
}) {
  if (next) {
    return next;
  }

  return type === "recovery" ? "/reset-password" : "/select-event";
}
