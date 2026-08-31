import { router, type Href } from "expo-router";

import {
  AppButton,
  AppHeader,
  AppText,
  EmptyState,
  ErrorState,
  LoadingState,
  Screen
} from "@mobile/components";
import { useActiveEvent } from "@mobile/features/event-context";
import { useMobileI18n } from "@mobile/features/i18n";

import { useClientHome } from "./client.queries";
import { ClientTransferCard } from "./client-transfer-card";

export function ClientHomeScreen() {
  const event = useActiveEvent();
  const { text } = useMobileI18n();
  const home = useClientHome();

  if (home.isLoading) {
    return (
      <Screen>
        <LoadingState label={text("client.loading")} />
      </Screen>
    );
  }
  if (!home.data) {
    return (
      <Screen>
        <ErrorState
          message={text("client.loadFailed")}
          onRetry={() => void home.refetch()}
          retryLabel={text("common.retry")}
        />
      </Screen>
    );
  }

  return (
    <Screen testID="client-home-screen">
      <AppHeader
        subtitle={event.membership?.eventName}
        title={text(
          home.data.currentTransfer ? "client.homeTitle" : "ui.whereTo"
        )}
      />
      <AppButton
        icon="add-circle-outline"
        label={text("client.requestTransfer")}
        onPress={() => router.push("/(client)/request" as Href)}
        variant="primary"
      />
      <AppText variant="section">{text("client.currentTransfer")}</AppText>
      {home.data.currentTransfer ? (
        <ClientTransferCard transfer={home.data.currentTransfer} />
      ) : (
        <EmptyState message={text("client.noCurrentTransfer")} />
      )}
      <AppText variant="section">{text("client.nextTransfer")}</AppText>
      {home.data.nextTransfer ? (
        <ClientTransferCard transfer={home.data.nextTransfer} />
      ) : (
        <EmptyState message={text("client.noNextTransfer")} />
      )}
      <AppText variant="secondary" tone="muted">
        {text("client.summaryValue", home.data.summary)}
      </AppText>
    </Screen>
  );
}
