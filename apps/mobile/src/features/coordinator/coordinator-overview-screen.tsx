import { router, type Href } from "expo-router";
import {
  AppButton,
  AppCard,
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
      "activeTransfers",
      overview.data.activeTransfers,
      "/(coordinator)/transfers"
    ],
    [
      "pendingTransfers",
      overview.data.pendingTransfers,
      "/(coordinator)/transfers"
    ],
    [
      "needsAttention",
      overview.data.needsAttention,
      "/(coordinator)/transfers"
    ],
    ["activeDrivers", overview.data.activeDrivers, "/(coordinator)/live-map"],
    ["openIncidents", overview.data.openIncidents, "/(coordinator)/incidents"]
  ] as const;
  return (
    <Screen testID="coordinator-overview-screen">
      <AppHeader
        subtitle={event.membership?.eventName}
        title={text("coordinator.overview")}
      />
      {cards.map(([key, count, path]) => (
        <AppCard key={key}>
          <AppText>{text(`coordinator.${key}`)}</AppText>
          <AppText variant="title">{String(count)}</AppText>
          <AppButton
            label={text("coordinator.open")}
            onPress={() => router.push(path as Href)}
          />
        </AppCard>
      ))}
    </Screen>
  );
}
