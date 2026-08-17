import { router } from "expo-router";
import * as Notifications from "expo-notifications";
import { type PropsWithChildren, useCallback, useEffect, useRef } from "react";

import { useAuth } from "@mobile/features/auth";
import { useActiveEvent } from "@mobile/features/event-context";

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function NotificationObserver({ children }: PropsWithChildren) {
  const auth = useAuth();
  const event = useActiveEvent();
  const handledRef = useRef<string | null>(null);

  const openResponse = useCallback(
    async (response: Notifications.NotificationResponse | null) => {
      if (
        !response ||
        response.notification.request.identifier === handledRef.current
      )
        return;
      const data = response.notification.request.content.data ?? {};
      const transferId =
        typeof data.transferId === "string" ? data.transferId : null;
      const eventId = typeof data.eventId === "string" ? data.eventId : null;
      if (
        auth.status !== "authenticated" ||
        !transferId ||
        !UUID.test(transferId) ||
        !eventId ||
        !UUID.test(eventId)
      )
        return;
      const membership = event.availableMemberships.find(
        (item) =>
          item.eventId === eventId &&
          item.role === "driver" &&
          item.status === "active"
      );
      if (!membership) return;
      if (event.membership?.eventId !== eventId) {
        const selected = await event.selectEvent(eventId);
        if (!selected.ok) return;
      }
      handledRef.current = response.notification.request.identifier;
      Notifications.clearLastNotificationResponse();
      router.push({
        pathname: "/(driver)/transfers/[id]",
        params: { id: transferId }
      });
    },
    [auth.status, event]
  );

  useEffect(() => {
    void openResponse(Notifications.getLastNotificationResponse());
    const subscription = Notifications.addNotificationResponseReceivedListener(
      (response) => void openResponse(response)
    );
    return () => subscription.remove();
  }, [openResponse]);

  return children;
}
