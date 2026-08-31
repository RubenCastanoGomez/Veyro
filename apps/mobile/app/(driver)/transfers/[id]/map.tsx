import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Alert, Platform, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { AppHeader, AppText, Screen } from "@mobile/components";
import { useDriverHome, useDriverTransfer } from "@mobile/features/driver";
import { useActiveEvent } from "@mobile/features/event-context";
import { useMobileI18n } from "@mobile/features/i18n";
import {
  fetchDriverRoute,
  openExternalNavigation,
  routeDestination,
  ServiceMap
} from "@mobile/features/maps";
import { getSupabaseClient } from "@mobile/services/supabase";
import { useMobileTheme } from "@mobile/theme";

export default function DriverTransferMapRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const event = useActiveEvent();
  const home = useDriverHome();
  const transfer = useDriverTransfer(id ?? "");
  const { text } = useMobileI18n();
  const theme = useMobileTheme();
  const eventId = event.membership?.eventId ?? "";
  const location = useQuery({
    enabled: Boolean(home.data?.driverId && eventId),
    queryFn: async () => {
      const { data, error } = await getSupabaseClient()
        .from("driver_locations")
        .select("latitude, longitude")
        .eq("event_id", eventId)
        .eq("driver_id", home.data?.driverId ?? "")
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    queryKey: ["mobile", "event-scoped", eventId, "driver", "location"],
    refetchInterval: 15_000,
    refetchIntervalInBackground: false
  });
  const route = useQuery({
    enabled: Boolean(eventId && id && transfer.data),
    queryFn: ({ signal }) => fetchDriverRoute(eventId, id ?? "", signal),
    queryKey: [
      "mobile",
      "event-scoped",
      eventId,
      "driver",
      "route",
      id,
      transfer.data?.status
    ],
    staleTime: 60_000
  });
  useEffect(() => {
    if (!route.error) return;
    const error = route.error as { code?: unknown; status?: unknown };
    console.warn("[veyro-mobile] driver_route_failed", {
      code: typeof error.code === "string" ? error.code : "request_failed",
      status: typeof error.status === "number" ? error.status : null
    });
  }, [route.error]);
  if (!transfer.data)
    return (
      <Screen>
        <AppText>{text("driver.loading")}</AppText>
      </Screen>
    );
  const destination = routeDestination(transfer.data);
  function chooseNavigation() {
    const open = (app: "apple" | "google" | "waze") => {
      void openExternalNavigation(app, destination, destination.name).then(
        (opened) => {
          if (!opened) Alert.alert(text("driver.navigationUnavailable"));
        }
      );
    };
    Alert.alert(text("driver.navigationTitle"), undefined, [
      ...(Platform.OS === "ios"
        ? [
            {
              onPress: () => open("apple"),
              text: text("driver.navigationApps.apple")
            }
          ]
        : []),
      {
        onPress: () => open("google"),
        text: text("driver.navigationApps.google")
      },
      {
        onPress: () => open("waze"),
        text: text("driver.navigationApps.waze")
      },
      { style: "cancel", text: text("common.cancel") }
    ]);
  }
  return (
    <Screen
      contentStyle={{ padding: 0, maxWidth: undefined, gap: 8 }}
      scroll={false}
      testID="driver-service-map-screen"
    >
      <View
        style={{
          paddingHorizontal: theme.spacing.comfortable,
          paddingTop: theme.spacing.md,
          gap: theme.spacing.sm
        }}
      >
        <AppHeader
          onBack={() => router.back()}
          backLabel={text("common.back")}
          title={text("driver.openMap")}
          subtitle={text("driver.routeEta", {
            minutes: route.data
              ? Math.ceil(route.data.durationSeconds / 60)
              : "--"
          })}
        />
        {route.isError ? (
          <AppText tone="danger">{text("driver.routeUnavailable")}</AppText>
        ) : null}
      </View>
      <ServiceMap
        driverLabel={text("driver.driverMarker")}
        driverLocation={location.data ?? null}
        fitLabel={text("driver.fitRoute")}
        navigateLabel={text("driver.openNavigation")}
        onNavigate={chooseNavigation}
        recenterLabel={text("driver.recenter")}
        route={route.data ?? null}
        transfer={transfer.data}
      />
    </Screen>
  );
}
