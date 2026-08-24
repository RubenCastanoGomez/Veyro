import { router, type Href } from "expo-router";

import {
  AppButton,
  AppCard,
  AppHeader,
  AppText,
  ErrorState,
  LoadingState,
  Screen,
  StatusBadge
} from "@mobile/components";
import { useMobileI18n } from "@mobile/features/i18n";

import { useCoordinatorDrivers } from "./coordinator.queries";

export function CoordinatorDriverDetailScreen({
  driverId
}: {
  driverId: string;
}) {
  const { text } = useMobileI18n();
  const drivers = useCoordinatorDrivers();
  const driver = drivers.data?.find((item) => item.id === driverId);

  if (drivers.isLoading)
    return (
      <Screen>
        <LoadingState label={text("coordinator.loading")} />
      </Screen>
    );
  if (!driver)
    return (
      <Screen>
        <ErrorState
          message={text("coordinator.driverUnavailable")}
          onRetry={() => void drivers.refetch()}
          retryLabel={text("common.retry")}
        />
      </Screen>
    );

  return (
    <Screen testID="coordinator-driver-detail-screen">
      <AppHeader subtitle={driver.vehicleLabel} title={driver.name} />
      <AppCard>
        <AppText>{text("coordinator.operationalStatus")}</AppText>
        <StatusBadge label={text(`statuses.driver.${driver.status}`)} />
        <StatusBadge label={text(`statuses.activity.${driver.activity}`)} />
        <StatusBadge
          label={text(`statuses.freshness.${driver.freshness}`)}
          tone={driver.freshness === "fresh" ? "positive" : "warning"}
        />
      </AppCard>
      <AppCard>
        <AppText>{text("coordinator.shift")}</AppText>
        <AppText tone="muted">
          {driver.shiftStartedAt
            ? text("coordinator.shiftStarted", {
                time: new Date(driver.shiftStartedAt).toLocaleString()
              })
            : text("coordinator.offShift")}
        </AppText>
        <AppText tone="muted">
          {driver.lastLocationAt
            ? text("coordinator.lastLocation", {
                time: new Date(driver.lastLocationAt).toLocaleString()
              })
            : text("coordinator.noLocation")}
        </AppText>
      </AppCard>
      {driver.phone ? (
        <AppCard>
          <AppText>{text("coordinator.contact")}</AppText>
          <AppText>{driver.phone}</AppText>
        </AppCard>
      ) : null}
      {driver.currentTransferId ? (
        <AppButton
          label={text("coordinator.openCurrentTransfer")}
          onPress={() =>
            router.push({
              pathname: "/(coordinator)/transfers/[id]",
              params: { id: driver.currentTransferId }
            } as unknown as Href)
          }
          variant="primary"
        />
      ) : (
        <AppText tone="muted">{text("coordinator.noCurrentTransfer")}</AppText>
      )}
    </Screen>
  );
}
