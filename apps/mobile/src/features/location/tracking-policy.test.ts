import {
  getTrackingMode,
  LOCATION_PENDING_TTL_MS,
  trackingProfiles
} from "./tracking-policy";

describe("adaptive Driver tracking policy", () => {
  it("uses bounded foreground, background and standby profiles", () => {
    expect(getTrackingMode("driver_en_route", true)).toBe("active_foreground");
    expect(getTrackingMode("driver_en_route", false)).toBe("active_background");
    expect(getTrackingMode("completed", true)).toBe("standby");
    expect(trackingProfiles.active_foreground).toEqual({
      accuracy: "high",
      distanceInterval: 20,
      timeInterval: 8_000
    });
    expect(trackingProfiles.active_background).toEqual({
      accuracy: "high",
      distanceInterval: 30,
      timeInterval: 15_000
    });
    expect(trackingProfiles.standby.accuracy).toBe("balanced");
    expect(LOCATION_PENDING_TTL_MS).toBe(5 * 60 * 1000);
  });
});
