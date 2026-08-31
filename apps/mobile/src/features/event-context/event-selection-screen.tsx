import { router } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";

import {
  AppButton,
  AppCard,
  AppHeader,
  AppText,
  Screen,
  StatusBadge
} from "@mobile/components";
import { useAuth } from "@mobile/features/auth/auth-provider";
import { useMobileI18n } from "@mobile/features/i18n";

import { useActiveEvent } from "./event-context-provider";

export function EventSelectionScreen() {
  const auth = useAuth();
  const event = useActiveEvent();
  const { locale, text } = useMobileI18n();
  const [selectingId, setSelectingId] = useState<string | null>(null);

  async function selectEvent(eventId: string) {
    setSelectingId(eventId);
    const result = await event.selectEvent(eventId);
    setSelectingId(null);

    if (result.ok) {
      router.replace("/bootstrap");
    }
  }

  return (
    <Screen testID="event-selection-screen">
      <AppHeader
        title={text("events.title")}
        subtitle={text("events.description")}
      />
      <View style={styles.list}>
        {event.availableMemberships.map((membership) => (
          <AppCard key={membership.membershipId}>
            <AppText variant="cardTitle">{membership.eventName}</AppText>
            <AppText tone="muted">
              {membership.organizationName ??
                text("events.organizationUnknown")}
            </AppText>
            <StatusBadge
              tone="info"
              label={text("events.role", {
                role: text(`roles.${membership.role}`)
              })}
            />
            {membership.startsAt ? (
              <AppText tone="muted" variant="caption">
                {text("events.startsAt", {
                  date: new Intl.DateTimeFormat(locale, {
                    dateStyle: "medium"
                  }).format(new Date(membership.startsAt))
                })}
              </AppText>
            ) : null}
            <AppButton
              loading={selectingId === membership.eventId}
              icon="arrow-forward-outline"
              disabled={selectingId !== null}
              label={text(
                selectingId === membership.eventId
                  ? "events.selecting"
                  : "events.select"
              )}
              onPress={() => void selectEvent(membership.eventId)}
              variant="primary"
            />
          </AppCard>
        ))}
      </View>
      {event.errorCode ? (
        <AppText accessibilityLiveRegion="polite" tone="danger">
          {text("events.errors.refresh")}
        </AppText>
      ) : null}
      <AppButton
        icon="refresh-outline"
        variant="tertiary"
        label={text("common.refresh")}
        onPress={() => void event.refreshMemberships()}
      />
      <AppButton
        icon="log-out-outline"
        variant="tertiary"
        label={text("auth.actions.signOut")}
        onPress={() => void auth.signOut()}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: 12
  }
});
