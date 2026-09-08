import { getOutboxRetryDelay } from "./offline-sync-timing";

describe("offline outbox retry scheduling", () => {
  it("wakes when retryAt becomes due without a network transition", () => {
    const now = Date.parse("2026-09-01T10:00:00.000Z");
    expect(getOutboxRetryDelay("2026-09-01T10:02:00.000Z", now)).toBe(120_000);
    expect(getOutboxRetryDelay("2026-09-01T09:59:00.000Z", now)).toBe(0);
  });

  it("does not schedule invalid or absent retries", () => {
    expect(getOutboxRetryDelay(null)).toBeNull();
    expect(getOutboxRetryDelay("invalid")).toBeNull();
  });
});
