import { router } from "expo-router";
import { useState } from "react";

import {
  AppButton,
  AppHeader,
  IdentityCard,
  AppText,
  Screen
} from "@mobile/components";
import { useAuth } from "@mobile/features/auth";
import { useActiveEvent } from "@mobile/features/event-context";
import { useMobileI18n } from "@mobile/features/i18n";
import { LegalLinks } from "@mobile/features/legal";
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
      <AppHeader title={text("client.profile")} />
      <IdentityCard
        name={event.profile?.fullName ?? text("shell.profileNameUnavailable")}
        detail={event.membership?.eventName}
      />
      <AppButton
        icon="notifications-outline"
        label={text("client.enableNotifications")}
        onPress={() =>
          void registerMobilePushNotifications(locale)
            .then((result) => setPushStatus(result.status))
            .catch(() => setPushStatus("failed"))
        }
      />
      {pushStatus ? (
        <AppText tone="muted">
          {text(`driver.notificationStatuses.${pushStatus}`)}
        </AppText>
      ) : null}
      <OfflineConflictPanel />
      <LegalLinks />
      {event.availableMemberships.length > 1 ? (
        <AppButton
          icon="swap-horizontal-outline"
          label={text("events.change")}
          onPress={() =>
            void event.clearEvent().then(() => router.replace("/select-event"))
          }
        />
      ) : null}
      <AppButton
        icon="log-out-outline"
        label={text("auth.actions.signOut")}
        onPress={() =>
          void disableMobilePushNotifications()
            .catch(() => {})
            .then(() => auth.signOut())
            .then(() => router.replace("/(auth)/login"))
        }
        variant="danger"
      />
    </Screen>
  );
}
