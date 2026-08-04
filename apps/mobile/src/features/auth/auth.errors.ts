import type { AuthErrorCode } from "./auth.types";

export function mapAuthError(error: unknown): AuthErrorCode {
  const status =
    error && typeof error === "object" && "status" in error
      ? Number(error.status)
      : null;
  const message =
    error instanceof Error ? error.message.toLowerCase() : String(error);

  if (status === 429) {
    return "rate_limited";
  }

  if (
    message.includes("network") ||
    message.includes("fetch") ||
    message.includes("offline") ||
    message.includes("timeout")
  ) {
    return "network_unavailable";
  }

  if (
    message.includes("refresh token") ||
    message.includes("session") ||
    status === 401
  ) {
    return "session_expired";
  }

  if (status === 400 || message.includes("invalid login")) {
    return "invalid_credentials";
  }

  return "unexpected";
}
