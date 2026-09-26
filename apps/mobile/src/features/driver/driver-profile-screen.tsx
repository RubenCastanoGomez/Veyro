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
import { useDriverTracking } from "@mobile/features/location";
import {
  disableDriverPushNotifications,
  registerDriverPushNotifications
} from "@mobile/features/notifications";
export function DriverProfileScreen() {
  const auth = useAuth();
  const event = useActiveEvent();
  const tracking = useDriverTracking();
  const { locale, text } = useMobileI18n();
  const [pushStatus, setPushStatus] = useState<string | null>(null);

  async function enableNotifications() {
    if (!auth.user) return;
    try {
      const result = await registerDriverPushNotifications(locale);
      setPushStatus(text("driver.notificationStatuses." + result.status));
    } catch {
      setPushStatus(text("driver.notificationStatuses.failed"));
    }
  }

  async function signOut() {
    await Promise.allSettled([
      tracking.stop(),
      auth.user ? disableDriverPushNotifications() : Promise.resolve()
    ]);
    await auth.signOut();
    router.replace("/(auth)/login");
  }

  return (
    <Screen>
      <AppHeader title={text("driver.profile")} />
      <IdentityCard
        name={event.profile?.fullName ?? text("shell.profileNameUnavailable")}
        detail={event.membership?.eventName}
      />
      <AppButton
        icon="notifications-outline"
        label={text("driver.enableNotifications")}
        onPress={() => void enableNotifications()}
      />
      {pushStatus ? (
        <AppText>
          {text("driver.notificationStatus", { status: pushStatus })}
        </AppText>
      ) : null}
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
        onPress={() => void signOut()}
        variant="danger"
      />
    </Screen>
  );
}
