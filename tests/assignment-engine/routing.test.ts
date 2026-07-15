import { describe, expect, it } from "vitest";

import {
  createHaversineRoutingProvider,
  defaultAssignmentConfig,
  travelMinutes
} from "@/lib/assignment-engine";

describe("Haversine routing provider", () => {
  it("returns normalized low-confidence distance and duration", () => {
    const provider = createHaversineRoutingProvider(defaultAssignmentConfig);
    const estimate = provider.estimateTravelTime(
      { latitude: 39.57, longitude: 2.65 },
      { latitude: 39.5517, longitude: 2.7388 }
    );

    expect(estimate.provider).toBe("haversine");
    expect(estimate.confidence).toBe("low");
    expect(estimate.distanceMeters).toBeGreaterThan(7000);
    expect(estimate.durationSeconds).toBeGreaterThan(0);
    expect(travelMinutes(estimate)).toBeGreaterThan(10);
  });

  it("enforces the minimum estimate for very short routes", () => {
    const provider = createHaversineRoutingProvider(defaultAssignmentConfig);
    const estimate = provider.estimateTravelTime(
      { latitude: 39.57, longitude: 2.65 },
      { latitude: 39.57, longitude: 2.65 }
    );

    expect(travelMinutes(estimate)).toBe(
      defaultAssignmentConfig.minimumTravelMinutes
    );
  });
});
