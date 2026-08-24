import {
  AppButton,
  AppHeader,
  AppText,
  EmptyState,
  ErrorState,
  LoadingState,
  Screen
} from "@mobile/components";
import { useMobileI18n } from "@mobile/features/i18n";

import { useClientTransfers } from "./client.queries";
import { ClientTransferCard } from "./client-transfer-card";

export function ClientTransfersScreen() {
  const { text } = useMobileI18n();
  const active = useClientTransfers("active");
  const upcoming = useClientTransfers("upcoming");
  const history = useClientTransfers("history");
  const activeItems = active.data?.pages.flatMap((page) => page.items) ?? [];
  const upcomingItems =
    upcoming.data?.pages.flatMap((page) => page.items) ?? [];
  const historyItems = history.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <Screen testID="client-transfers-screen">
      <AppHeader title={text("client.transfers")} />
      {[active, upcoming, history].some((query) => query.isError) ? (
        <ErrorState
          message={text("client.loadFailed")}
          onRetry={() => {
            void active.refetch();
            void upcoming.refetch();
            void history.refetch();
          }}
          retryLabel={text("common.retry")}
        />
      ) : null}
      {[active, upcoming, history].some((query) => query.isLoading) ? (
        <LoadingState label={text("client.loading")} />
      ) : null}
      <AppText>{text("client.activeTransfers")}</AppText>
      {activeItems.map((item) => (
        <ClientTransferCard key={item.id} transfer={item} />
      ))}
      {!active.isLoading && !activeItems.length ? (
        <EmptyState message={text("client.noActiveTransfers")} />
      ) : null}
      {active.hasNextPage ? (
        <AppButton
          disabled={active.isFetchingNextPage}
          label={text("client.loadMore")}
          onPress={() => void active.fetchNextPage()}
        />
      ) : null}
      <AppText>{text("client.upcomingTransfers")}</AppText>
      {upcomingItems.map((item) => (
        <ClientTransferCard key={item.id} transfer={item} />
      ))}
      {!upcoming.isLoading && !upcomingItems.length ? (
        <EmptyState message={text("client.noUpcomingTransfers")} />
      ) : null}
      {upcoming.hasNextPage ? (
        <AppButton
          disabled={upcoming.isFetchingNextPage}
          label={text("client.loadMore")}
          onPress={() => void upcoming.fetchNextPage()}
        />
      ) : null}
      <AppText>{text("client.history")}</AppText>
      {historyItems.map((item) => (
        <ClientTransferCard key={item.id} transfer={item} />
      ))}
      {history.hasNextPage ? (
        <AppButton
          disabled={history.isFetchingNextPage}
          label={text("client.loadMore")}
          onPress={() => void history.fetchNextPage()}
        />
      ) : null}
      {!history.isLoading && !historyItems.length ? (
        <EmptyState message={text("client.noHistory")} />
      ) : null}
    </Screen>
  );
}
