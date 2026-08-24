import { useQueryClient } from "@tanstack/react-query";
import { type PropsWithChildren, useEffect } from "react";

import { useActiveEvent } from "@mobile/features/event-context";
import { getSupabaseClient } from "@mobile/services/supabase";

import { clientQueryKeys } from "./client.queries";

export function ClientRealtimeProvider({ children }: PropsWithChildren) {
  const event = useActiveEvent();
  const queryClient = useQueryClient();
  const eventId =
    event.membership?.role === "client" ? event.membership.eventId : null;

  useEffect(() => {
    if (!eventId) return;
    let pending = false;
    const refresh = () => {
      if (pending) return;
      pending = true;
      queueMicrotask(() => {
        pending = false;
        void queryClient.invalidateQueries({
          queryKey: clientQueryKeys.root(eventId)
        });
      });
    };
    const channel = getSupabaseClient()
      .channel(`mobile-client:${eventId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          filter: `event_id=eq.${eventId}`,
          schema: "public",
          table: "transfers"
        },
        refresh
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") refresh();
      });
    return () => {
      void getSupabaseClient().removeChannel(channel);
    };
  }, [eventId, queryClient]);

  return children;
}
