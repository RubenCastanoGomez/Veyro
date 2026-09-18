import { Linking, Platform } from "react-native";
import * as Location from "expo-location";

import type { TransferStatus } from "@veyro/domain";

import { mobileBrand } from "@mobile/config/branding";

import { DRIVER_LOCATION_TASK } from "./background-task";
import { getInstallationId } from "./installation";
import { sendCurrentDriverLocation } from "./location-client";
import { pendingLocationStore, trackingStateStore } from "./tracking-state";
import { getTrackingMode, trackingProfiles } from "./tracking-policy";

function expoAccuracy(value: "balanced" | "high") {
  return value === "high" ? Location.Accuracy.High : Location.Accuracy.Balanced;
}

export async function getDriverTrackingStatus() {
  const [foreground, background, running] = await Promise.all([
    Location.getForegroundPermissionsAsync(),
    Location.getBackgroundPermissionsAsync(),
    Location.hasStartedLocationUpdatesAsync(DRIVER_LOCATION_TASK)
  ]);
  return {
    background: background.status,
    foreground: foreground.status,
    running
  };
}

export async function requestDriverLocationPermissions() {
  let foreground = await Location.getForegroundPermissionsAsync();
  if (foreground.status !== "granted")
    foreground = await Location.requestForegroundPermissionsAsync();
  if (foreground.status !== "granted")
    return { background: "denied" as const, foreground: foreground.status };

  let background = await Location.getBackgroundPermissionsAsync();
  if (background.status !== "granted")
    background = await Location.requestBackgroundPermissionsAsync();
  return { background: background.status, foreground: foreground.status };
}

export async function startDriverTracking(
  eventId: string,
  transferStatus: TransferStatus | null,
  options?: {
    foreground?: boolean;
    notificationBody?: string;
    notificationTitle?: string;
    requestPermissions?: boolean;
  }
) {
  const foreground = options?.foreground ?? true;
  const permissions =
    options?.requestPermissions === false
      ? await Promise.all([
          Location.getForegroundPermissionsAsync(),
          Location.getBackgroundPermissionsAsync()
        ]).then(([foregroundPermission, backgroundPermission]) => ({
          background: backgroundPermission.status,
          foreground: foregroundPermission.status
        }))
      : await requestDriverLocationPermissions();
  if (permissions.foreground !== "granted")
    return { started: false, status: "denied" as const };

  const installationId = await getInstallationId();
  const existing = await trackingStateStore.get();
  await trackingStateStore.set({
    eventId,
    installationId,
    sequence:
      existing?.eventId === eventId &&
      existing.installationId === installationId
        ? existing.sequence
        : 0
  });

  if (await Location.hasStartedLocationUpdatesAsync(DRIVER_LOCATION_TASK)) {
    await Location.stopLocationUpdatesAsync(DRIVER_LOCATION_TASK);
  }
  const profile = trackingProfiles[getTrackingMode(transferStatus, foreground)];
  const backgroundProfile =
    trackingProfiles[getTrackingMode(transferStatus, false)];
  await Location.startLocationUpdatesAsync(DRIVER_LOCATION_TASK, {
    accuracy: expoAccuracy(profile.accuracy),
    activityType: Location.ActivityType.AutomotiveNavigation,
    deferredUpdatesDistance: backgroundProfile.distanceInterval,
    deferredUpdatesInterval: backgroundProfile.timeInterval,
    distanceInterval: profile.distanceInterval,
    foregroundService:
      Platform.OS === "android"
        ? {
            notificationBody:
              options?.notificationBody ??
              "Veyro is using your location during your shift.",
            notificationColor: mobileBrand.colors.accent,
            notificationTitle:
              options?.notificationTitle ?? "Veyro tracking active"
          }
        : undefined,
    pausesUpdatesAutomatically: true,
    showsBackgroundLocationIndicator: true,
    timeInterval: profile.timeInterval
  });

  return {
    started: true,
    status:
      permissions.background === "granted"
        ? ("active" as const)
        : ("limited" as const)
  };
}

export async function stopDriverTracking() {
  if (await Location.hasStartedLocationUpdatesAsync(DRIVER_LOCATION_TASK)) {
    await Location.stopLocationUpdatesAsync(DRIVER_LOCATION_TASK);
  }
  await Promise.all([trackingStateStore.clear(), pendingLocationStore.clear()]);
}

export async function flushPendingDriverLocation() {
  const pending = await pendingLocationStore.get();
  if (!pending) return false;
  if (pending.expiresAt < Date.now()) {
    await pendingLocationStore.clear();
    return false;
  }
  await sendCurrentDriverLocation(pending.eventId, pending.point);
  await pendingLocationStore.clear();
  return true;
}

export function openLocationSettings() {
  return Linking.openSettings();
}
