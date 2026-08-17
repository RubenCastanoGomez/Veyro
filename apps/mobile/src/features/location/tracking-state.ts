import type { DriverLocationUpdateRequest } from "@veyro/api-contracts";

import { secureStorage } from "@mobile/storage";

const TRACKING_KEY = "veyro.mobile.driver-tracking.v1";
const PENDING_KEY = "veyro.mobile.driver-location-pending.v1";

export type TrackingState = {
  eventId: string;
  installationId: string;
  sequence: number;
};

export type PendingLocation = {
  eventId: string;
  expiresAt: number;
  point: DriverLocationUpdateRequest;
};

async function readJson<T>(key: string): Promise<T | null> {
  const value = await secureStorage.getItem(key);
  if (!value) return null;
  try {
    return JSON.parse(value) as T;
  } catch {
    await secureStorage.removeItem(key);
    return null;
  }
}

export const trackingStateStore = {
  clear: () => secureStorage.removeItem(TRACKING_KEY),
  get: () => readJson<TrackingState>(TRACKING_KEY),
  async nextSequence() {
    const current = await readJson<TrackingState>(TRACKING_KEY);
    if (!current) throw new Error("tracking_state_unavailable");
    const next = { ...current, sequence: current.sequence + 1 };
    await secureStorage.setItem(TRACKING_KEY, JSON.stringify(next));
    return next;
  },
  set: (value: TrackingState) =>
    secureStorage.setItem(TRACKING_KEY, JSON.stringify(value))
};

export const pendingLocationStore = {
  clear: () => secureStorage.removeItem(PENDING_KEY),
  get: () => readJson<PendingLocation>(PENDING_KEY),
  set: (value: PendingLocation) =>
    secureStorage.setItem(PENDING_KEY, JSON.stringify(value))
};
