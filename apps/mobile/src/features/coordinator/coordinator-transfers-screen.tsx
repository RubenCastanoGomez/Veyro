import { router, type Href } from "expo-router";
import { useState } from "react";
import { AppButton, AppCard, AppText, Screen } from "@mobile/components";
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
      <AppText variant="title">{text("coordinator.transfers")}</AppText>
      {(["active", "pending", "needs_attention", "recent"] as const).map(
        (value) => (
          <AppButton
            key={value}
            label={text(`coordinator.transferModes.${value}`)}
            onPress={() => setMode(value)}
            variant={mode === value ? "primary" : "secondary"}
          />
        )
      )}
      {items.map((item) => (
        <AppCard key={item.id}>
          <AppText>{item.passengerReference}</AppText>
          <AppText>{`${item.originName} → ${item.destinationName}`}</AppText>
          <AppText
            tone={item.status === "needs_attention" ? "danger" : "muted"}
          >
            {text("coordinator.statusValue", { status: item.status })}
          </AppText>
          <AppButton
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
        <AppText tone="muted">{text("coordinator.noTransfers")}</AppText>
      ) : null}
    </Screen>
  );
}
