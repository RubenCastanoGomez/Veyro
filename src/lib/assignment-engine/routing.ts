import { haversineDistanceKm } from "./distance";
import type {
  AssignmentConfig,
  GeoPoint,
  RoutingProvider,
  TravelEstimate
} from "./types";

export function createHaversineRoutingProvider(
  config: Pick<
    AssignmentConfig,
    "averageKph" | "minimumTravelMinutes" | "urbanFactor"
  >
): RoutingProvider {
  return {
    name: "haversine",
    estimateTravelTime(from: GeoPoint, to: GeoPoint): TravelEstimate {
      const distanceMeters = Math.round(haversineDistanceKm(from, to) * 1000);
      const rawSeconds =
        (distanceMeters / 1000 / config.averageKph) * 3600 * config.urbanFactor;
      const durationSeconds = Math.max(
        config.minimumTravelMinutes * 60,
        Math.ceil(rawSeconds)
      );

      return {
        confidence: "low",
        distanceMeters,
        durationSeconds,
        provider: "haversine"
      };
    }
  };
}

export function travelMinutes(estimate: TravelEstimate): number {
  return Math.ceil(estimate.durationSeconds / 60);
}
