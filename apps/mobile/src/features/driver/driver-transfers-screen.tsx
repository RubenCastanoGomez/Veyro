import { router } from "expo-router";
import { AppButton, AppCard, AppText, Screen } from "@mobile/components";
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
      <AppText variant="title">{text("driver.transfers")}</AppText>
      <AppText>{text("driver.activeTransfers")}</AppText>
      {activeItems.map((transfer) => (
        <AppCard key={transfer.id}>
          <AppText>
            {transfer.origin.name + " → " + transfer.destination.name}
          </AppText>
          <AppText tone="muted">
            {new Date(transfer.requestedPickupAt).toLocaleString() +
              " · " +
              transfer.status}
          </AppText>
          {transfer.notes ? (
            <AppText tone="muted">{text("driver.hasInstructions")}</AppText>
          ) : null}
          <AppButton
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
        <AppText tone="muted">{text("driver.noActiveTransfers")}</AppText>
      ) : null}
      <AppText>{text("driver.recentHistory")}</AppText>
      {historyItems.map((transfer) => (
        <AppCard key={transfer.id}>
          <AppText>
            {transfer.origin.name + " → " + transfer.destination.name}
          </AppText>
          <AppText tone="muted">
            {new Date(transfer.requestedPickupAt).toLocaleString() +
              " · " +
              transfer.status}
          </AppText>
          <AppButton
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
