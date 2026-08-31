import { getStatusTone } from "./status";

describe("shared status presentation", () => {
  it.each([
    ["requested", "neutral"],
    ["assigning", "info"],
    ["assigned", "info"],
    ["confirmed", "info"],
    ["driver_en_route", "info"],
    ["driver_arrived", "positive"],
    ["passenger_on_board", "info"],
    ["completed", "positive"],
    ["needs_attention", "warning"],
    ["attention_required", "warning"],
    ["rejected", "danger"],
    ["cancelled", "neutral"],
    ["open", "warning"],
    ["under_review", "warning"],
    ["resolved", "positive"],
    ["dismissed", "neutral"],
    ["fresh", "positive"],
    ["stale", "warning"],
    ["offline", "neutral"]
  ])("uses the same semantic tone for %s in every role", (status, tone) => {
    expect(getStatusTone(status)).toBe(tone);
  });
  it("does not turn unknown statuses into success or danger", () => {
    expect(getStatusTone("future_status")).toBe("neutral");
  });
});
