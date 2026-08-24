import { Platform } from "react-native";
import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";

import { getDictionary, translate, type Locale } from "@veyro/i18n";
import { getInstallationId } from "@mobile/features/location/installation";
import { getSupabaseClient } from "@mobile/services/supabase";

export async function registerMobilePushNotifications(locale: Locale) {
  if (!Device.isDevice) return { status: "unavailable" as const };
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("driver-operations", {
      importance: Notifications.AndroidImportance.HIGH,
      name: translate(getDictionary(locale), "mobile.push.channel"),
      vibrationPattern: [0, 200, 150, 200]
    });
  }
  let permission = await Notifications.getPermissionsAsync();
  if (permission.status !== "granted")
    permission = await Notifications.requestPermissionsAsync();
  if (permission.status !== "granted") return { status: "denied" as const };
  const projectId =
    Constants.expoConfig?.extra?.eas?.projectId ??
    Constants.easConfig?.projectId;
  if (!projectId) return { status: "unavailable" as const };
  const pushToken = (await Notifications.getExpoPushTokenAsync({ projectId }))
    .data;
  const installationId = await getInstallationId();
  const { error } = await getSupabaseClient().rpc(
    "register_mobile_device_installation",
    {
      target_app_version: Constants.expoConfig?.version ?? "0.1.0",
      target_expo_push_token: pushToken,
      target_installation_id: installationId,
      target_locale: locale,
      target_platform: Platform.OS === "ios" ? "ios" : "android"
    }
  );
  if (error) throw new Error(error.message);
  return { status: "registered" as const };
}

export async function disableMobilePushNotifications() {
  const installationId = await getInstallationId();
  const { error } = await getSupabaseClient().rpc(
    "disable_mobile_device_installation",
    { target_installation_id: installationId }
  );
  if (error) throw new Error(error.message);
}

export const registerDriverPushNotifications = registerMobilePushNotifications;
export const disableDriverPushNotifications = disableMobilePushNotifications;
