export type MobileApiErrorCode =
  | "bad_request"
  | "conflict"
  | "forbidden"
  | "internal_error"
  | "not_found"
  | "rate_limited"
  | "routing_unavailable"
  | "unauthorized"
  | "validation_failed";

export type MobileApiError = {
  code: string;
  correlationId: string;
  fieldErrors?: Record<string, string>;
  messageKey: string;
  retryable: boolean;
};

export type MobileApiErrorResponse = {
  error: MobileApiError;
};
