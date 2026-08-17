import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@veyro/database-types";

export type RecoveryLinkPayload =
  | { code: string; type: "pkce" }
  | { accessToken: string; refreshToken: string; type: "tokens" };

export function parseRecoveryLink(
  value: string,
  expectedScheme: string
): RecoveryLinkPayload | null {
  try {
    const url = new URL(value);
    const scheme = url.protocol.replace(":", "");
    const route = `${url.hostname}${url.pathname}`.replace(/^\/|\/$/g, "");

    if (
      scheme !== expectedScheme ||
      (route !== "recovery" &&
        route !== "auth/recovery" &&
        route !== "reset-password" &&
        route !== "auth/reset-password")
    ) {
      return null;
    }

    const fragment = new URLSearchParams(url.hash.replace(/^#/, ""));
    const code = url.searchParams.get("code");
    const accessToken =
      url.searchParams.get("access_token") ?? fragment.get("access_token");
    const refreshToken =
      url.searchParams.get("refresh_token") ?? fragment.get("refresh_token");

    if (code) {
      return { code, type: "pkce" };
    }

    if (accessToken && refreshToken) {
      return { accessToken, refreshToken, type: "tokens" };
    }

    return null;
  } catch {
    return null;
  }
}

export async function applyRecoveryLink(
  client: SupabaseClient<Database>,
  payload: RecoveryLinkPayload
) {
  if (payload.type === "pkce") {
    const { error } = await client.auth.exchangeCodeForSession(payload.code);
    return !error;
  }

  const { error } = await client.auth.setSession({
    access_token: payload.accessToken,
    refresh_token: payload.refreshToken
  });
  return !error;
}
