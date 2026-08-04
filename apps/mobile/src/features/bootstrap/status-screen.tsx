import { router } from "expo-router";

import { AppButton, AppCard, AppText, Screen } from "@mobile/components";
import { useAuth } from "@mobile/features/auth";
import { useActiveEvent } from "@mobile/features/event-context";
import { useMobileI18n } from "@mobile/features/i18n";
import { useNetwork } from "@mobile/features/network";

type StatusScreenProps = {
  kind: "offline" | "unauthorized" | "upgradeRequired";
};

export function StatusScreen({ kind }: StatusScreenProps) {
  const auth = useAuth();
  const event = useActiveEvent();
  const network = useNetwork();
  const { text } = useMobileI18n();

  async function retry() {
    const networkStatus = await network.refresh();

    if (networkStatus === "online") {
      await auth.refreshSession();
      await event.refreshMemberships();
      router.replace("/bootstrap");
    }
  }

  return (
    <Screen testID={`${kind}-screen`}>
      <AppText variant="title">{text(`status.${kind}.title`)}</AppText>
      <AppCard>
        <AppText>{text(`status.${kind}.description`)}</AppText>
      </AppCard>
      {kind !== "upgradeRequired" ? (
        <AppButton
          label={text("common.retry")}
          onPress={() => void retry()}
          variant="primary"
        />
      ) : null}
      {kind !== "upgradeRequired" ? (
        <AppButton
          label={text("auth.actions.signOut")}
          onPress={() => {
            void auth.signOut().then(() => router.replace("/(auth)/login"));
          }}
        />
      ) : null}
    </Screen>
  );
}
