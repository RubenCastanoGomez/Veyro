import { router } from "expo-router";
import { useState } from "react";

import { AppButton, AppCard, AppText, Screen } from "@mobile/components";
import { useAuth } from "@mobile/features/auth";
import { useActiveEvent } from "@mobile/features/event-context";
import { useMobileI18n } from "@mobile/features/i18n";
import { OfflineConflictPanel } from "@mobile/features/offline";
import {
  disableMobilePushNotifications,
  registerMobilePushNotifications
} from "@mobile/features/notifications";

export function ClientProfileScreen() {
  const auth = useAuth();
  const event = useActiveEvent();
  const { locale, text } = useMobileI18n();
  const [pushStatus, setPushStatus] = useState<string | null>(null);
  return (
    <Screen>
      <AppText variant="title">{text("client.profile")}</AppText>
      <AppCard>
        <AppText>
          {event.profile?.fullName ?? text("shell.profileNameUnavailable")}
        </AppText>
        <AppText tone="muted">{event.membership?.eventName}</AppText>
      </AppCard>
      <AppButton
        label={text("client.enableNotifications")}
        onPress={() =>
          void registerMobilePushNotifications(locale)
            .then((result) => setPushStatus(result.status))
            .catch(() => setPushStatus("failed"))
        }
      />
      {pushStatus ? <AppText tone="muted">{pushStatus}</AppText> : null}
      <OfflineConflictPanel />
      {event.availableMemberships.length > 1 ? (
        <AppButton
          label={text("events.change")}
          onPress={() =>
            void event.clearEvent().then(() => router.replace("/select-event"))
          }
        />
      ) : null}
      <AppButton
        label={text("auth.actions.signOut")}
        onPress={() =>
          void disableMobilePushNotifications()
            .catch(() => {})
            .then(() => auth.signOut())
            .then(() => router.replace("/(auth)/login"))
        }
        variant="primary"
      />
    </Screen>
  );
}
