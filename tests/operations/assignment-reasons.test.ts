import { describe, expect, it } from "vitest";

import { normalizeAssignmentFailureReason } from "@/features/operations/assignment-reasons";

describe("assignment failure reason labels", () => {
  it("keeps known machine-readable reasons", () => {
    expect(normalizeAssignmentFailureReason("vehicle_capacity")).toBe(
      "vehicle_capacity"
    );
  });

  it("maps legacy prose and unknown reasons to translated safe keys", () => {
    expect(
      normalizeAssignmentFailureReason(
        "No driver is available with fresh location and compatible vehicle."
      )
    ).toBe("no_drivers_available");
    expect(normalizeAssignmentFailureReason("Unexpected provider prose")).toBe(
      "no_compatible_candidate"
    );
  });
});
