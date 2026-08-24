import { AppButton, AppText, Screen } from "@mobile/components";
import { useMobileI18n } from "@mobile/features/i18n";

import { useClientTransfers } from "./client.queries";
import { ClientTransferCard } from "./client-transfer-card";

export function ClientTransfersScreen() {
  const { text } = useMobileI18n();
  const active = useClientTransfers("active");
  const history = useClientTransfers("history");
  const activeItems = active.data?.pages.flatMap((page) => page.items) ?? [];
  const historyItems = history.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <Screen testID="client-transfers-screen">
      <AppText variant="title">{text("client.transfers")}</AppText>
      <AppText>{text("client.activeTransfers")}</AppText>
      {activeItems.map((item) => (
        <ClientTransferCard key={item.id} transfer={item} />
      ))}
      {!active.isLoading && !activeItems.length ? (
        <AppText tone="muted">{text("client.noActiveTransfers")}</AppText>
      ) : null}
      {active.hasNextPage ? (
        <AppButton
          disabled={active.isFetchingNextPage}
          label={text("client.loadMore")}
          onPress={() => void active.fetchNextPage()}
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
    </Screen>
  );
}
