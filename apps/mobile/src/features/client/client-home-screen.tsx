import { router, type Href } from "expo-router";

import {
  AppButton,
  AppCard,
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
        title={text("client.homeTitle")}
      />
      <AppButton
        label={text("client.requestTransfer")}
        onPress={() => router.push("/(client)/request" as Href)}
        variant="primary"
      />
      <AppCard>
        <AppText>{text("client.summary")}</AppText>
        <AppText tone="muted">
          {text("client.summaryValue", home.data.summary)}
        </AppText>
      </AppCard>
      <AppText>{text("client.currentTransfer")}</AppText>
      {home.data.currentTransfer ? (
        <ClientTransferCard transfer={home.data.currentTransfer} />
      ) : (
        <EmptyState message={text("client.noCurrentTransfer")} />
      )}
      <AppText>{text("client.nextTransfer")}</AppText>
      {home.data.nextTransfer ? (
        <ClientTransferCard transfer={home.data.nextTransfer} />
      ) : (
        <EmptyState message={text("client.noNextTransfer")} />
      )}
    </Screen>
  );
}
