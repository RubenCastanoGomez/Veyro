export const MOBILE_API_VERSION = "v1" as const;
export const MOBILE_API_BASE_PATH =
  `/api/mobile/${MOBILE_API_VERSION}` as const;
export const ACTIVE_EVENT_HEADER = "x-veyro-event-id" as const;
export const IDEMPOTENCY_KEY_HEADER = "idempotency-key" as const;

export type MobileApiVersion = typeof MOBILE_API_VERSION;
