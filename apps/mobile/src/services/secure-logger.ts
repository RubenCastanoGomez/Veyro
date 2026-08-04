type LogContext = Record<string, unknown>;

const sensitiveKey =
  /authorization|cookie|email|jwt|otp|password|refresh.?token|session|token/i;

export function redactSensitiveValues(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(redactSensitiveValues);
  }

  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([key, item]) => [
        key,
        sensitiveKey.test(key) ? "[REDACTED]" : redactSensitiveValues(item)
      ])
    );
  }

  return value;
}

export const secureLogger = {
  event(name: string, context?: LogContext) {
    if (!__DEV__ || process.env.NODE_ENV === "test") {
      return;
    }

    console.info(
      `[veyro-mobile] ${name}`,
      redactSensitiveValues(context ?? {})
    );
  }
};
