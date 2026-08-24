import { describe, expect, it } from "vitest";

import { getDriverStatusAfterIncident } from "@/features/operations/incident-resolution-status";

describe("incident resolution operational recovery", () => {
  it.each([
    ["driver_en_route", "en_route_to_pickup"],
    ["driver_arrived", "waiting"],
    ["passenger_on_board", "transporting"],
    ["in_progress", "transporting"],
    ["assigned", "reserved"],
    ["confirmed", "reserved"],
    [null, "available"],
    ["completed", "available"]
  ])("maps %s to %s", (transferStatus, expected) => {
    expect(getDriverStatusAfterIncident(transferStatus)).toBe(expected);
  });
});
