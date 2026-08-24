import { useQueryClient } from "@tanstack/react-query";
import { type PropsWithChildren, useEffect } from "react";
import { useActiveEvent } from "@mobile/features/event-context";
import { getSupabaseClient } from "@mobile/services/supabase";
import { coordinatorQueryKeys } from "./coordinator.queries";

export function CoordinatorRealtimeProvider({ children }: PropsWithChildren) {
  const event = useActiveEvent();
  const queryClient = useQueryClient();
  const eventId =
    event.membership?.role === "coordinator" ? event.membership.eventId : null;
  useEffect(() => {
    if (!eventId) return;
    let pending = false;
    const refresh = () => {
      if (pending) return;
      pending = true;
      setTimeout(() => {
        pending = false;
        void queryClient.invalidateQueries({
          queryKey: coordinatorQueryKeys.root(eventId)
        });
      }, 250);
    };
    const channel = getSupabaseClient().channel(
      `mobile-coordinator:${eventId}`
    );
    for (const table of [
      "transfers",
      "incidents",
      "driver_locations",
      "driver_shifts"
    ] as const) {
      channel.on(
        "postgres_changes",
        {
          event: "*",
          filter: `event_id=eq.${eventId}`,
          schema: "public",
          table
        },
        refresh
      );
    }
    channel.subscribe((status) => status === "SUBSCRIBED" && refresh());
    return () => {
      void getSupabaseClient().removeChannel(channel);
    };
  }, [eventId, queryClient]);
  return children;
}
