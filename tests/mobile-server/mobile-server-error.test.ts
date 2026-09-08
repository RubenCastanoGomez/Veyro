import { z } from "zod";
import { describe, expect, it } from "vitest";

import {
  MobileServerError,
  normalizeMobileServerError
} from "@/lib/mobile/server-error";

const requestSchema = z.object({
  expectedUpdatedAt: z.string().datetime(),
  id: z.string().uuid(),
  mode: z.enum(["active", "history", "upcoming"]),
  notes: z.string().max(2_000)
});

describe("mobile server error normalization", () => {
  it.each([
    [{ mode: "all" }, "mode"],
    [{ expectedUpdatedAt: "yesterday" }, "expectedUpdatedAt"],
    [{ id: "not-a-uuid" }, "id"],
    [{ notes: "x".repeat(2_001) }, "notes"]
  ])("returns a non-retryable 400 for malformed input", (override, field) => {
    const result = requestSchema.safeParse({
      expectedUpdatedAt: "2026-09-01T10:00:00.000Z",
      id: "11111111-1111-4111-8111-111111111111",
      mode: "active",
      notes: "valid",
      ...override
    });
    expect(result.success).toBe(false);
    if (result.success) return;

    const normalized = normalizeMobileServerError(result.error);
    expect(normalized.error).toMatchObject({
      code: "validation_failed",
      status: 400
    });
    expect(normalized.fieldErrors).toHaveProperty(field);
  });

  it("preserves known errors and classifies unexpected failures as internal", () => {
    expect(
      normalizeMobileServerError(new MobileServerError("forbidden", 403)).error
    ).toMatchObject({ code: "forbidden", status: 403 });
    expect(normalizeMobileServerError(new Error("database detail"))).toEqual({
      error: expect.objectContaining({ code: "internal", status: 500 }),
      fieldErrors: undefined
    });
  });

  it("accepts a valid request", () => {
    expect(
      requestSchema.safeParse({
        expectedUpdatedAt: "2026-09-01T10:00:00.000Z",
        id: "11111111-1111-4111-8111-111111111111",
        mode: "upcoming",
        notes: "valid"
      }).success
    ).toBe(true);
  });
});
