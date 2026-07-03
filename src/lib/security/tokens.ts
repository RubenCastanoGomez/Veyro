import { createHash, randomBytes } from "node:crypto";

export function generateSecureToken() {
  return randomBytes(32).toString("base64url");
}

export function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

export function maskEmail(email: string) {
  const normalized = normalizeEmail(email);
  const [localPart = "", domain = ""] = normalized.split("@");

  if (!domain) {
    return "••••";
  }

  const visibleStart = localPart.slice(0, 2);
  const visibleEnd = localPart.length > 4 ? localPart.slice(-1) : "";

  return `${visibleStart}${"•".repeat(Math.max(2, localPart.length - 3))}${visibleEnd}@${domain}`;
}

export function safeRedirectPath(value: string | null | undefined) {
  if (!value || !value.startsWith("/") || value.startsWith("//")) {
    return null;
  }

  try {
    const parsed = new URL(value, "http://veyro.local");

    if (parsed.origin !== "http://veyro.local") {
      return null;
    }

    const path = `${parsed.pathname}${parsed.search}${parsed.hash}`;

    if (!isAllowedRedirectPath(parsed.pathname)) {
      return null;
    }

    return path;
  } catch {
    return null;
  }
}

function isAllowedRedirectPath(pathname: string) {
  const exactPaths = new Set([
    "/",
    "/client/dashboard",
    "/driver/dashboard",
    "/forgot-password",
    "/login",
    "/no-events",
    "/register",
    "/reset-password",
    "/select-event",
    "/unauthorized",
    "/verify-email"
  ]);

  if (exactPaths.has(pathname)) {
    return true;
  }

  return ["/client/", "/coordinator/", "/driver/", "/invite/", "/join/"].some(
    (prefix) => pathname.startsWith(prefix)
  );
}
