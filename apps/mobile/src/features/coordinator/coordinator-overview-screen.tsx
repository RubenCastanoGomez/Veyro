import { router, type Href } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Pressable, StyleSheet, View } from "react-native";
import { useMobileTheme } from "@mobile/theme";
import {
  AppButton,
  AppHeader,
  AppText,
  ErrorState,
  LoadingState,
  Screen
} from "@mobile/components";
import { useActiveEvent } from "@mobile/features/event-context";
import { useMobileI18n } from "@mobile/features/i18n";
import { useCoordinatorOverview } from "./coordinator.queries";

export function CoordinatorOverviewScreen() {
  const { text } = useMobileI18n();
  const event = useActiveEvent();
  const overview = useCoordinatorOverview();
  const theme = useMobileTheme();
  if (overview.isLoading)
    return (
      <Screen>
        <LoadingState label={text("coordinator.loading")} />
      </Screen>
    );
  if (!overview.data)
    return (
      <Screen>
        <ErrorState
          message={text("coordinator.loadFailed")}
          onRetry={() => void overview.refetch()}
          retryLabel={text("common.retry")}
        />
      </Screen>
    );
  const cards = [
    [
      "needsAttention",
      overview.data.needsAttention,
      "/(coordinator)/transfers",
      "warning-outline"
    ],
    [
      "openIncidents",
      overview.data.openIncidents,
      "/(coordinator)/incidents",
      "alert-circle-outline"
    ],
    [
      "activeTransfers",
      overview.data.activeTransfers,
      "/(coordinator)/transfers",
      "car-outline"
    ],
    [
      "pendingTransfers",
      overview.data.pendingTransfers,
      "/(coordinator)/transfers",
      "time-outline"
    ],
    [
      "activeDrivers",
      overview.data.activeDrivers,
      "/(coordinator)/live-map",
      "people-outline"
    ]
  ] as const;
  return (
    <Screen testID="coordinator-overview-screen">
      <AppHeader
        subtitle={event.membership?.eventName}
        title={text("coordinator.overview")}
      />
      <View style={styles.grid}>
        {cards.map(([key, count, path, icon]) => (
          <Pressable
            key={key}
            accessibilityRole="button"
            accessibilityLabel={`${text(`coordinator.${key}`)}: ${count}`}
            onPress={() => router.push(path as Href)}
            style={({ pressed }) => [
              styles.metric,
              theme.shadow,
              {
                borderRadius: theme.radius.lg,
                backgroundColor: theme.colors.surface,
                opacity: pressed ? 0.72 : 1
              }
            ]}
          >
            <Ionicons
              name={icon}
              size={22}
              color={
                count > 0 && ["needsAttention", "openIncidents"].includes(key)
                  ? theme.colors.warning
                  : theme.colors.primary
              }
              accessible={false}
            />
            <AppText variant="metric">{String(count)}</AppText>
            <AppText variant="secondary" tone="muted">
              {text(`coordinator.${key}`)}
            </AppText>
          </Pressable>
        ))}
      </View>
      <AppButton
        label={text("coordinator.liveMapTab")}
        icon="map-outline"
        variant="primary"
        onPress={() => router.push("/(coordinator)/live-map" as Href)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  metric: { flexGrow: 1, flexBasis: "45%", minWidth: 130, padding: 20, gap: 8 }
});
