import { router, type Href } from "expo-router";

import {
  AppButton,
  AppCard,
  AppHeader,
  AppText,
  EmptyState,
  ErrorState,
  LoadingState,
  Screen,
  StatusBadge
} from "@mobile/components";
import { useMobileI18n } from "@mobile/features/i18n";
import { useCoordinatorDrivers } from "./coordinator.queries";
export function CoordinatorDriversScreen() {
  const { text } = useMobileI18n();
  const drivers = useCoordinatorDrivers();
  return (
    <Screen>
      <AppHeader title={text("coordinator.drivers")} />
      {drivers.isLoading ? (
        <LoadingState label={text("coordinator.loading")} />
      ) : null}
      {drivers.isError ? (
        <ErrorState
          message={text("coordinator.loadFailed")}
          onRetry={() => void drivers.refetch()}
          retryLabel={text("common.retry")}
        />
      ) : null}
      {(drivers.data ?? []).map((driver) => (
        <AppCard key={driver.id}>
          <AppText>{driver.name}</AppText>
          <StatusBadge label={text(`statuses.activity.${driver.activity}`)} />
          <StatusBadge
            label={text(`statuses.freshness.${driver.freshness}`)}
            tone={driver.freshness === "fresh" ? "positive" : "warning"}
          />
          <AppText tone="muted">
            {driver.vehicleLabel ?? text("coordinator.unassigned")}
          </AppText>
          <AppButton
            label={text("coordinator.details")}
            onPress={() =>
              router.push({
                pathname: "/(coordinator)/more/drivers/[id]",
                params: { id: driver.id }
              } as unknown as Href)
            }
          />
        </AppCard>
      ))}
      {!drivers.isLoading && !drivers.data?.length ? (
        <EmptyState message={text("coordinator.noDrivers")} />
      ) : null}
    </Screen>
  );
}
