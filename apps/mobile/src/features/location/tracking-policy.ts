import type { TransferStatus } from "@veyro/domain";

export type TrackingMode =
  "active_background" | "active_foreground" | "standby";

export const LOCATION_PENDING_TTL_MS = 5 * 60 * 1000;
export const LOCATION_SIGNIFICANT_DISTANCE_METERS = 50;

export const trackingProfiles = {
  active_background: {
    accuracy: "high",
    distanceInterval: 30,
    timeInterval: 15_000
  },
  active_foreground: {
    accuracy: "high",
    distanceInterval: 20,
    timeInterval: 8_000
  },
  standby: { accuracy: "balanced", distanceInterval: 75, timeInterval: 45_000 }
} as const;

export function getTrackingMode(
  transferStatus: TransferStatus | null,
  foreground: boolean
): TrackingMode {
  const active =
    transferStatus !== null &&
    !["completed", "cancelled", "rejected", "no_show"].includes(transferStatus);
  if (!active) return "standby";
  return foreground ? "active_foreground" : "active_background";
}
