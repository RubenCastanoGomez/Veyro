import { z } from "zod";

export class MobileServerError extends Error {
  constructor(
    readonly code:
      | "conflict"
      | "forbidden"
      | "internal"
      | "not_found"
      | "rate_limited"
      | "unauthorized"
      | "validation_failed",
    readonly status: number
  ) {
    super(code);
    this.name = "MobileServerError";
  }
}

export function normalizeMobileServerError(error: unknown) {
  if (error instanceof MobileServerError) {
    return { error, fieldErrors: undefined };
  }

  if (error instanceof z.ZodError) {
    return {
      error: new MobileServerError("validation_failed", 400),
      fieldErrors: Object.fromEntries(
        error.issues.map((issue) => [
          issue.path.join(".") || "request",
          issue.code
        ])
      )
    };
  }

  return {
    error: new MobileServerError("internal", 500),
    fieldErrors: undefined
  };
}
