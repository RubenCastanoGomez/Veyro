import { useQueryClient } from "@tanstack/react-query";
import { type PropsWithChildren, useEffect, useRef } from "react";

import { useAuth } from "@mobile/features/auth";
import { useActiveEvent } from "@mobile/features/event-context";
import { useNetwork } from "@mobile/features/network";
import { MobileApiError } from "@mobile/services/mobile-api";
import { outbox } from "@mobile/storage";

import { updateClientTransferNotes } from "@mobile/features/client/client.service";

export function OfflineSyncProvider({ children }: PropsWithChildren) {
  const auth = useAuth();
  const event = useActiveEvent();
  const network = useNetwork();
  const queryClient = useQueryClient();
  const running = useRef(false);

  useEffect(() => {
    const eventId = event.membership?.eventId;
    if (
      network.status !== "online" ||
      auth.status !== "authenticated" ||
      !eventId ||
      running.current
    )
      return;

    running.current = true;
    void (async () => {
      const items = await outbox.pending(eventId);
      for (const item of items) {
        await outbox.setStatus(item.id, "sending");
        try {
          if (item.kind === "client_note_update") {
            await updateClientTransferNotes({
              eventId: item.eventId,
              expectedUpdatedAt: item.expectedVersion ?? "",
              notes:
                typeof item.payload.notes === "string"
                  ? item.payload.notes
                  : null,
              transferId: item.entityId
            });
          }
          await outbox.setStatus(item.id, "acknowledged");
        } catch (error) {
          if (error instanceof MobileApiError && error.status === 409) {
            await outbox.setStatus(item.id, "conflict");
          } else {
            const retryMinutes = Math.min(30, 2 ** Math.min(item.attempts, 4));
            await outbox.setStatus(item.id, "failed", {
              retryAt: new Date(
                Date.now() + retryMinutes * 60_000
              ).toISOString()
            });
          }
        }
      }
      await queryClient.invalidateQueries({
        queryKey: ["mobile", "event-scoped", eventId]
      });
    })().finally(() => {
      running.current = false;
    });
  }, [auth.status, event.membership?.eventId, network.status, queryClient]);

  return children;
}
