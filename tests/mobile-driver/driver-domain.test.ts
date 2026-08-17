import { describe, expect, it } from "vitest";

import {
  deriveDriverOperationalActivity,
  getDriverLocationFreshness
} from "@veyro/domain";

const base = {
  hasActiveIncident: false,
  hasActiveShift: true,
  locationFreshness: "fresh" as const,
  standbyMode: null,
  status: "available" as const,
  transferStatus: null
};

describe("mobile Driver operational activity", () => {
  it.each([
    [{ ...base, hasActiveShift: false }, "off_shift"],
    [{ ...base, locationFreshness: "offline" as const }, "offline"],
    [{ ...base, hasActiveIncident: true }, "incident"],
    [
      { ...base, transferStatus: "passenger_on_board" as const },
      "transporting"
    ],
    [
      { ...base, transferStatus: "driver_arrived" as const },
      "waiting_for_passenger"
    ],
    [
      { ...base, transferStatus: "driver_en_route" as const },
      "en_route_to_pickup"
    ],
    [{ ...base, standbyMode: "shuttle_rotation" as const }, "shuttle_rotation"],
    [{ ...base, status: "break" as const }, "break"],
    [base, "available"]
  ])(
    "derives precedence without translated database state",
    (input, expected) => {
      expect(deriveDriverOperationalActivity(input)).toBe(expected);
    }
  );

  it("centralizes fresh, stale and offline boundaries", () => {
    const now = new Date("2026-08-17T12:00:00.000Z");
    expect(getDriverLocationFreshness("2026-08-17T11:59:00.000Z", now)).toBe(
      "fresh"
    );
    expect(getDriverLocationFreshness("2026-08-17T11:58:00.000Z", now)).toBe(
      "stale"
    );
    expect(getDriverLocationFreshness("2026-08-17T11:54:59.000Z", now)).toBe(
      "offline"
    );
    expect(getDriverLocationFreshness(null, now)).toBe("offline");
  });
});
