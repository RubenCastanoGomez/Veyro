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
  StatusBadge,
  TripSummary
} from "@mobile/components";
import { useMobileI18n } from "@mobile/features/i18n";
import { useCoordinatorTransfers } from "./coordinator.queries";

export function CoordinatorTransfersScreen() {
  const { text } = useMobileI18n();
  const [mode, setMode] = useState<
    "active" | "needs_attention" | "pending" | "recent"
  >("active");
  const transfers = useCoordinatorTransfers(mode);
  const items = transfers.data?.pages.flatMap((page) => page.items) ?? [];
  return (
    <Screen testID="coordinator-transfers-screen">
      <AppHeader title={text("coordinator.transfers")} />
      <AppSelect
        label={text("coordinator.transferFilter")}
        onValueChange={setMode}
        options={(
          ["active", "pending", "needs_attention", "recent"] as const
        ).map((value) => ({
          label: text(`coordinator.transferModes.${value}`),
          value
        }))}
        placeholder={text("coordinator.transferFilter")}
        value={mode}
      />
      {transfers.isLoading ? (
        <LoadingState label={text("coordinator.loading")} />
      ) : null}
      {transfers.isError ? (
        <ErrorState
          message={text("coordinator.loadFailed")}
          onRetry={() => void transfers.refetch()}
          retryLabel={text("common.retry")}
        />
      ) : null}
      {items.map((item) => (
        <AppCard key={item.id}>
          <AppText variant="secondary" tone="muted">
            {item.passengerReference}
          </AppText>
          <StatusBadge
            status={item.status}
            label={text(`statuses.transfer.${item.status}`)}
            tone={item.status === "needs_attention" ? "danger" : "neutral"}
          />
          <TripSummary
            origin={item.originName}
            destination={item.destinationName}
            time={new Date(item.requestedPickupAt).toLocaleString()}
          />
          <AppButton
            icon="arrow-forward-outline"
            variant="tertiary"
            label={text("coordinator.details")}
            onPress={() =>
              router.push({
                pathname: "/(coordinator)/transfers/[id]",
                params: { id: item.id }
              } as unknown as Href)
            }
          />
        </AppCard>
      ))}
      {transfers.hasNextPage ? (
        <AppButton
          disabled={transfers.isFetchingNextPage}
          label={text("coordinator.loadMore")}
          onPress={() => void transfers.fetchNextPage()}
        />
      ) : null}
      {!items.length && !transfers.isLoading ? (
        <EmptyState message={text("coordinator.noTransfers")} />
      ) : null}
    </Screen>
  );
}
