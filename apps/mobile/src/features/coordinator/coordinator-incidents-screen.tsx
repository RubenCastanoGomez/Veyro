import { router, type Href } from "expo-router";
import { useState } from "react";
import {
  AppButton,
  AppCard,
  AppHeader,
  AppSelect,
  AppText,
  EmptyState,
  ErrorState,
  LoadingState,
  Screen,
  StatusBadge
} from "@mobile/components";
import { useMobileI18n } from "@mobile/features/i18n";
import { useCoordinatorIncidents } from "./coordinator.queries";

export function CoordinatorIncidentsScreen() {
  const { text } = useMobileI18n();
  const [mode, setMode] = useState<"open" | "recent" | "under_review">("open");
  const incidents = useCoordinatorIncidents(mode);
  const items = incidents.data?.pages.flatMap((page) => page.items) ?? [];
  return (
    <Screen testID="coordinator-incidents-screen">
      <AppHeader title={text("coordinator.incidents")} />
      <AppSelect
        label={text("coordinator.incidentFilter")}
        onValueChange={setMode}
        options={(["open", "under_review", "recent"] as const).map((value) => ({
          label: text(`coordinator.incidentModes.${value}`),
          value
        }))}
        placeholder={text("coordinator.incidentFilter")}
        value={mode}
      />
      {incidents.isLoading ? (
        <LoadingState label={text("coordinator.loading")} />
      ) : null}
      {incidents.isError ? (
        <ErrorState
          message={text("coordinator.loadFailed")}
          onRetry={() => void incidents.refetch()}
          retryLabel={text("common.retry")}
        />
      ) : null}
      {items.map((item) => (
        <AppCard key={item.id}>
          <AppText variant="cardTitle">
            {text("coordinator.incidentType", {
              type: text(`driver.incidentTypes.${item.type}`)
            })}
          </AppText>
          <AppText tone="muted" numberOfLines={3}>
            {item.description}
          </AppText>
          <StatusBadge
            status={item.status}
            label={text(`statuses.incident.${item.status}`)}
          />
          <AppButton
            icon="arrow-forward-outline"
            variant="tertiary"
            label={text("coordinator.details")}
            onPress={() =>
              router.push({
                pathname: "/(coordinator)/incidents/[id]",
                params: { id: item.id }
              } as unknown as Href)
            }
          />
        </AppCard>
      ))}
      {incidents.hasNextPage ? (
        <AppButton
          disabled={incidents.isFetchingNextPage}
          label={text("coordinator.loadMore")}
          onPress={() => void incidents.fetchNextPage()}
        />
      ) : null}
      {!items.length && !incidents.isLoading ? (
        <EmptyState message={text("coordinator.noIncidents")} />
      ) : null}
    </Screen>
  );
}
