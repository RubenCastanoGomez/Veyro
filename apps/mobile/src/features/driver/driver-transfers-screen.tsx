import { router } from "expo-router";
import {
  AppButton,
  AppCard,
  AppHeader,
  AppText,
  EmptyState,
  ErrorState,
  LoadingState,
  Screen,
  StatusBadge,
  TripSummary
} from "@mobile/components";
import { useMobileI18n } from "@mobile/features/i18n";
import { useDriverTransfers } from "./driver.queries";

export function DriverTransfersScreen() {
  const { text } = useMobileI18n();
  const active = useDriverTransfers("active");
  const history = useDriverTransfers("history");
  const activeItems = active.data?.pages.flatMap((page) => page.items) ?? [];
  const historyItems = history.data?.pages.flatMap((page) => page.items) ?? [];
  return (
    <Screen testID="driver-transfers-screen">
      <AppHeader title={text("driver.transfers")} />
      {active.isLoading ? (
        <LoadingState label={text("driver.loading")} />
      ) : null}
      {active.isError ? (
        <ErrorState
          message={text("driver.loadFailed")}
          onRetry={() => void active.refetch()}
          retryLabel={text("common.retry")}
        />
      ) : null}
      <AppText variant="section">{text("driver.activeTransfers")}</AppText>
      {activeItems.map((transfer) => (
        <AppCard key={transfer.id}>
          <StatusBadge
            status={transfer.status}
            label={text(`statuses.transfer.${transfer.status}`)}
          />
          <TripSummary
            origin={transfer.origin.name}
            destination={transfer.destination.name}
            time={new Date(transfer.requestedPickupAt).toLocaleString()}
          />
          {transfer.notes ? (
            <AppText tone="muted">{text("driver.hasInstructions")}</AppText>
          ) : null}
          <AppButton
            icon="arrow-forward-outline"
            variant="tertiary"
            label={text("driver.details")}
            onPress={() =>
              router.push({
                pathname: "/(driver)/transfers/[id]",
                params: { id: transfer.id }
              })
            }
          />
        </AppCard>
      ))}
      {!active.isLoading && !activeItems.length ? (
        <EmptyState message={text("driver.noActiveTransfers")} />
      ) : null}
      <AppText variant="section">{text("driver.recentHistory")}</AppText>
      {historyItems.map((transfer) => (
        <AppCard key={transfer.id}>
          <StatusBadge
            status={transfer.status}
            label={text(`statuses.transfer.${transfer.status}`)}
          />
          <TripSummary
            origin={transfer.origin.name}
            destination={transfer.destination.name}
            time={new Date(transfer.requestedPickupAt).toLocaleString()}
          />
          <AppButton
            icon="arrow-forward-outline"
            variant="tertiary"
            label={text("driver.details")}
            onPress={() =>
              router.push({
                pathname: "/(driver)/transfers/[id]",
                params: { id: transfer.id }
              })
            }
          />
        </AppCard>
      ))}
      {history.hasNextPage ? (
        <AppButton
          disabled={history.isFetchingNextPage}
          label={text("driver.loadMore")}
          onPress={() => void history.fetchNextPage()}
        />
      ) : null}
    </Screen>
  );
}
