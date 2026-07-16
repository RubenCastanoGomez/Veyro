import "server-only";

import { isLocale, type Locale } from "@/i18n/config";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export type ClientNotificationRecipient = {
  email: string;
  fullName: string;
  locale: Locale;
};

export async function getClientNotificationRecipient({
  clientId,
  fallbackLocale
}: {
  clientId: string;
  fallbackLocale: Locale;
}): Promise<ClientNotificationRecipient | null> {
  const admin = createSupabaseAdminClient();
  const [clientResult, profileResult] = await Promise.all([
    admin.auth.admin.getUserById(clientId),
    admin.from("profiles").select("full_name").eq("id", clientId).maybeSingle()
  ]);
  const client = clientResult.data.user;

  if (clientResult.error || !client?.email) {
    return null;
  }

  const preferredLocale = client.user_metadata?.preferred_locale;

  return {
    email: client.email,
    fullName: profileResult.data?.full_name ?? "",
    locale:
      typeof preferredLocale === "string" && isLocale(preferredLocale)
        ? preferredLocale
        : fallbackLocale
  };
}
