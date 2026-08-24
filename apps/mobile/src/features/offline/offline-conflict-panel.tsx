import { useQuery, useQueryClient } from "@tanstack/react-query";

import { AppButton, AppCard, AppText } from "@mobile/components";
import { useActiveEvent } from "@mobile/features/event-context";
import { useMobileI18n } from "@mobile/features/i18n";
import { outbox } from "@mobile/storage";

export function OfflineConflictPanel() {
  const event = useActiveEvent();
  const queryClient = useQueryClient();
  const { text } = useMobileI18n();
  const eventId = event.membership?.eventId ?? null;
  const conflicts = useQuery({
    enabled: Boolean(eventId),
    queryFn: () => outbox.conflicts(eventId ?? ""),
    queryKey: ["mobile", "offline-conflicts", eventId]
  });
  const items = conflicts.data ?? [];

  if (!items.length || !eventId) return null;

  async function discard(itemId: string) {
    await outbox.discard(itemId);
    await queryClient.invalidateQueries({
      queryKey: ["mobile", "event-scoped", eventId]
    });
    await conflicts.refetch();
  }

  return (
    <AppCard>
      <AppText>{text("offlineSync.conflictTitle")}</AppText>
      <AppText tone="muted">{text("offlineSync.conflictDescription")}</AppText>
      {items.map((item) => (
        <AppButton
          key={item.id}
          label={text("offlineSync.refreshAndDiscard")}
          onPress={() => void discard(item.id)}
        />
      ))}
    </AppCard>
  );
}
