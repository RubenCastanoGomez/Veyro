import { router, type Href } from "expo-router";

import { AppButton, AppCard, AppText, Screen } from "@mobile/components";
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
        <AppText>{text("client.loading")}</AppText>
      </Screen>
    );
  }
  if (!home.data) {
    return (
      <Screen>
        <AppText tone="danger">{text("client.loadFailed")}</AppText>
        <AppButton
          label={text("common.retry")}
          onPress={() => void home.refetch()}
        />
      </Screen>
    );
  }

  return (
    <Screen testID="client-home-screen">
      <AppText variant="title">{text("client.homeTitle")}</AppText>
      <AppText tone="muted">{event.membership?.eventName}</AppText>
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
        <AppText tone="muted">{text("client.noCurrentTransfer")}</AppText>
      )}
      <AppText>{text("client.nextTransfer")}</AppText>
      {home.data.nextTransfer ? (
        <ClientTransferCard transfer={home.data.nextTransfer} />
      ) : (
        <AppText tone="muted">{text("client.noNextTransfer")}</AppText>
      )}
    </Screen>
  );
}
