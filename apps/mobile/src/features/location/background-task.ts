import { AppState } from "react-native";
import * as Location from "expo-location";
import * as TaskManager from "expo-task-manager";

import { LOCATION_PENDING_TTL_MS } from "./tracking-policy";
import {
  isDriverLocationAuthorizationError,
  sendCurrentDriverLocation
} from "./location-client";
import { pendingLocationStore, trackingStateStore } from "./tracking-state";

export const DRIVER_LOCATION_TASK = "veyro-driver-current-location";

if (!TaskManager.isTaskDefined(DRIVER_LOCATION_TASK)) {
  TaskManager.defineTask<{ locations: Location.LocationObject[] }>(
    DRIVER_LOCATION_TASK,
    async ({ data, error }) => {
      if (error || !data?.locations.length) return;
      const location = data.locations.at(-1);
      if (!location) return;

      try {
        const state = await trackingStateStore.nextSequence();
        const point = {
          accuracyMeters: location.coords.accuracy,
          headingDegrees: location.coords.heading,
          installationId: state.installationId,
          latitude: location.coords.latitude,
          longitude: location.coords.longitude,
          recordedAt: new Date(location.timestamp).toISOString(),
          sequence: state.sequence,
          source:
            AppState.currentState === "active"
              ? ("foreground" as const)
              : ("background" as const),
          speedMetersPerSecond: location.coords.speed
        };

        try {
          await sendCurrentDriverLocation(state.eventId, point);
          await pendingLocationStore.clear();
        } catch (sendError) {
          if (isDriverLocationAuthorizationError(sendError)) {
            if (
              await Location.hasStartedLocationUpdatesAsync(
                DRIVER_LOCATION_TASK
              )
            ) {
              await Location.stopLocationUpdatesAsync(DRIVER_LOCATION_TASK);
            }
            await Promise.all([
              trackingStateStore.clear(),
              pendingLocationStore.clear()
            ]);
            return;
          }
          await pendingLocationStore.set({
            eventId: state.eventId,
            expiresAt: Date.now() + LOCATION_PENDING_TTL_MS,
            point
          });
        }
      } catch {
        // Background tasks intentionally avoid logging location or auth data.
      }
    }
  );
}
