const SENSITIVE_KEY =
  /authorization|cookie|set-cookie|access_token|refresh_token|token|password|otp|secret|api[_-]?key|service[_-]?role/i;

export function getInternalErrorMessage(error: unknown): string {
  return error && typeof error === "object" && "message" in error
    ? String(error.message)
    : "";
}

export function getSafeActionErrorMessage(translate?: (key: string) => string) {
  return translate
    ? translate("system.operationFailed")
    : "Operation could not be completed.";
}

export function redactForLog(
  value: unknown,
  seen = new WeakSet<object>()
): unknown {
  if (value === null || value === undefined) {
    return value;
  }

  if (value instanceof Error) {
    return {
      name: value.name
    };
  }

  if (Array.isArray(value)) {
    return value.map((entry) => redactForLog(entry, seen));
  }

  if (typeof value !== "object") {
    return value;
  }

  if (seen.has(value)) {
    return "[Circular]";
  }

  seen.add(value);

  return Object.fromEntries(
    Object.entries(value).map(([key, entry]) => [
      key,
      SENSITIVE_KEY.test(key) ? "[REDACTED]" : redactForLog(entry, seen)
    ])
  );
}
