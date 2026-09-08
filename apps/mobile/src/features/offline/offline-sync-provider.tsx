import { useQueryClient } from "@tanstack/react-query";
import { type PropsWithChildren, useEffect, useState } from "react";

import { useAuth } from "@mobile/features/auth";
import { useActiveEvent } from "@mobile/features/event-context";
import { useNetwork } from "@mobile/features/network";
import { MobileApiError } from "@mobile/services/mobile-api";
import { outbox } from "@mobile/storage";

import { updateClientTransferNotes } from "@mobile/features/client/client.service";
import { getOutboxRetryDelay } from "./offline-sync-timing";

export function OfflineSyncProvider({ children }: PropsWithChildren) {
  const auth = useAuth();
  const event = useActiveEvent();
  const network = useNetwork();
  const queryClient = useQueryClient();
  const [retryWake, setRetryWake] = useState(0);

  useEffect(() => {
    let cancelled = false;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    const eventId = event.membership?.eventId;
    if (
      network.status !== "online" ||
      auth.status !== "authenticated" ||
      !eventId
    )
      return () => undefined;

    void (async () => {
      const items = await outbox.pending(eventId);
      for (const item of items) {
        if (cancelled) return;
        await outbox.setStatus(item.id, "sending");
        if (cancelled) return;
        try {
          if (item.kind === "client_note_update") {
            await updateClientTransferNotes({
              eventId: item.eventId,
              expectedUpdatedAt: item.expectedVersion ?? "",
              idempotencyKey: item.idempotencyKey,
              notes:
                typeof item.payload.notes === "string"
                  ? item.payload.notes
                  : null,
              transferId: item.entityId
            });
          }
          if (cancelled) return;
          await outbox.setStatus(item.id, "acknowledged");
        } catch (error) {
          if (cancelled) return;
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
      if (cancelled) return;
      await queryClient.invalidateQueries({
        queryKey: ["mobile", "event-scoped", eventId]
      });
    })()
      .catch(() => {
        // A storage failure must not become an unhandled rejection.
      })
      .finally(async () => {
        if (cancelled) return;
        const retryAt = await outbox.nextRetryAt(eventId).catch(() => null);
        const delay = getOutboxRetryDelay(retryAt);
        if (delay !== null && !cancelled) {
          retryTimer = setTimeout(
            () => setRetryWake((value) => value + 1),
            delay
          );
        }
      });
    return () => {
      cancelled = true;
      if (retryTimer) clearTimeout(retryTimer);
    };
  }, [
    auth.status,
    auth.user?.id,
    event.membership?.eventId,
    network.status,
    queryClient,
    retryWake
  ]);

  return children;
}
