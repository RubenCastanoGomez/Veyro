import { publicConfig } from "@mobile/config";
import { getSupabaseClient } from "@mobile/services/supabase";
import { randomUUID } from "expo-crypto";

export class MobileApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string
  ) {
    super(code);
    this.name = "MobileApiError";
  }
}

export async function mobileApiFetch<T>(
  path: string,
  init: RequestInit = {},
  signal?: AbortSignal
): Promise<T> {
  const { data } = await getSupabaseClient().auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new MobileApiError(401, "unauthorized");
  if (!publicConfig.apiBaseUrl)
    throw new MobileApiError(503, "api_unavailable");
  const response = await fetch(new URL(path, publicConfig.apiBaseUrl), {
    ...init,
    headers: {
      Accept: "application/json",
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
      "X-Correlation-Id": randomUUID(),
      ...init.headers
    },
    signal
  });
  const payload = (await response.json()) as T & { error?: { code?: string } };
  if (!response.ok)
    throw new MobileApiError(
      response.status,
      payload.error?.code ?? "request_failed"
    );
  return payload;
}
