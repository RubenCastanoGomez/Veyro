import { describe, expect, it } from "vitest";

import { getClientTransferListFilter } from "@/features/mobile/client-transfer-list-mode";

describe("mobile Client transfer list modes", () => {
  const now = new Date("2026-08-24T18:00:00.000Z");

  it("keeps active and upcoming pickup boundaries disjoint", () => {
    expect(getClientTransferListFilter("active", now).pickupBoundary).toEqual({
      operator: "lt",
      value: now.toISOString()
    });
    expect(getClientTransferListFilter("upcoming", now).pickupBoundary).toEqual(
      { operator: "gte", value: now.toISOString() }
    );
  });

  it("uses terminal statuses without a pickup boundary for history", () => {
    const filter = getClientTransferListFilter("history", now);
    expect(filter.pickupBoundary).toBeNull();
    expect(filter.statuses).toEqual([
      "completed",
      "cancelled",
      "rejected",
      "no_show"
    ]);
  });
});
