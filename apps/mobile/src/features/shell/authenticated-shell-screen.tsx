import { router } from "expo-router";

import { AppButton, AppCard, AppText, Screen } from "@mobile/components";
import { useAuth } from "@mobile/features/auth";
import { useActiveEvent } from "@mobile/features/event-context";
import { useMobileI18n } from "@mobile/features/i18n";

export function AuthenticatedShellScreen() {
  const auth = useAuth();
  const event = useActiveEvent();
  const { text } = useMobileI18n();

  return (
    <Screen testID={`${event.membership?.role ?? "unknown"}-home-screen`}>
      <AppText variant="title">
        {text(`shell.roleTitle.${event.membership?.role ?? "client"}`)}
      </AppText>
      <AppCard>
        <AppText>
          {event.profile?.fullName ?? text("shell.profileNameUnavailable")}
        </AppText>
        <AppText tone="muted">{event.membership?.eventName}</AppText>
        <AppText tone="muted" variant="caption">
          {text("shell.authenticatedPlaceholder")}
        </AppText>
      </AppCard>
      {event.availableMemberships.length > 1 ? (
        <AppButton
          label={text("events.change")}
          onPress={() => {
            void event.clearEvent().then(() => router.replace("/select-event"));
          }}
        />
      ) : null}
      <AppButton
        label={text("auth.actions.signOut")}
        onPress={() => {
          void auth.signOut().then(() => router.replace("/(auth)/login"));
        }}
        variant="primary"
      />
    </Screen>
  );
}
