import { publicConfig } from "@mobile/config";
import { getSupabaseClient } from "@mobile/services/supabase";
import { randomUUID } from "expo-crypto";
import type { MobileApiErrorResponse } from "@veyro/api-contracts";

const MOBILE_API_TIMEOUT_MS = 15_000;

export class MobileApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly correlationId: string | null = null,
    readonly retryable = status >= 500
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
  throwIfAborted(signal);
  const { data } = await getSupabaseClient().auth.getSession();
  throwIfAborted(signal);
  const token = data.session?.access_token;
  if (!token) throw new MobileApiError(401, "unauthorized", null, false);
  if (!publicConfig.apiBaseUrl)
    throw new MobileApiError(503, "api_unavailable", null, true);
  const requestCorrelationId = randomUUID();
  const requestController = new AbortController();
  const abortRequest = () => requestController.abort(signal?.reason);
  if (signal?.aborted) {
    abortRequest();
  } else {
    signal?.addEventListener("abort", abortRequest, { once: true });
  }
  const timeout = setTimeout(
    () => requestController.abort(),
    MOBILE_API_TIMEOUT_MS
  );
  let response: Response;
  try {
    response = await fetch(new URL(path, publicConfig.apiBaseUrl), {
      ...init,
      headers: {
        Accept: "application/json",
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
        "X-Correlation-Id": requestCorrelationId,
        ...init.headers
      },
      signal: requestController.signal
    });
  } catch (error) {
    if (requestController.signal.aborted && !signal?.aborted) {
      throw new MobileApiError(
        504,
        "request_timeout",
        requestCorrelationId,
        true
      );
    }
    throw error;
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener("abort", abortRequest);
  }
  const payload = (await response.json().catch(() => null)) as
    (T & Partial<MobileApiErrorResponse>) | null;
  if (!response.ok) {
    const error = payload?.error;
    throw new MobileApiError(
      response.status,
      error?.code ?? "request_failed",
      error?.correlationId ??
        response.headers.get("x-correlation-id") ??
        requestCorrelationId,
      error?.retryable ?? response.status >= 500
    );
  }
  if (payload === null)
    throw new MobileApiError(
      502,
      "invalid_response",
      response.headers.get("x-correlation-id") ?? requestCorrelationId,
      true
    );
  return payload;
}

function throwIfAborted(signal?: AbortSignal) {
  if (!signal?.aborted) return;
  if (signal.reason instanceof Error) throw signal.reason;
  const error = new Error("The operation was aborted.");
  error.name = "AbortError";
  throw error;
}
