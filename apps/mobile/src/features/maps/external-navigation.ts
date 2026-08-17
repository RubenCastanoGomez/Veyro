import { Linking, Platform } from "react-native";
import type { MobileCoordinateDto } from "@veyro/api-contracts";

export type NavigationApp = "apple" | "google" | "waze";

export function externalNavigationUrl(
  app: NavigationApp,
  point: MobileCoordinateDto,
  label: string
) {
  const coordinate = point.latitude + "," + point.longitude;
  const safeLabel = encodeURIComponent(label.slice(0, 80));
  if (app === "waze")
    return "https://waze.com/ul?ll=" + coordinate + "&navigate=yes";
  if (app === "google")
    return (
      "https://www.google.com/maps/dir/?api=1&destination=" +
      coordinate +
      "&dir_action=navigate"
    );
  return "http://maps.apple.com/?daddr=" + coordinate + "&q=" + safeLabel;
}

export async function openExternalNavigation(
  app: NavigationApp,
  point: MobileCoordinateDto,
  label: string
) {
  if (app === "apple" && Platform.OS !== "ios") return false;
  const url = externalNavigationUrl(app, point, label);
  if (await Linking.canOpenURL(url)) {
    await Linking.openURL(url);
    return true;
  }
  return false;
}
