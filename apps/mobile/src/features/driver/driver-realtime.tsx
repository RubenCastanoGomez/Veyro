import { useQueryClient } from "@tanstack/react-query";
import { type PropsWithChildren, useEffect } from "react";

import { useAuth } from "@mobile/features/auth";
import { useActiveEvent } from "@mobile/features/event-context";
import { getSupabaseClient } from "@mobile/services/supabase";

import { driverQueryKeys } from "./driver.queries";

export function DriverRealtimeProvider({ children }: PropsWithChildren) {
  const auth = useAuth();
  const event = useActiveEvent();
  const queryClient = useQueryClient();
  const eventId =
    event.membership?.role === "driver" ? event.membership.eventId : null;

  useEffect(() => {
    if (!eventId || auth.status !== "authenticated") return;
    const client = getSupabaseClient();
    let refreshPending = false;
    const refresh = () => {
      if (refreshPending) return;
      refreshPending = true;
      queueMicrotask(() => {
        refreshPending = false;
        void queryClient.invalidateQueries({
          queryKey: driverQueryKeys.root(eventId)
        });
      });
    };

    const channel = client
      .channel("mobile-driver:" + eventId + ":" + (auth.user?.id ?? "unknown"))
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "transfers",
          filter: "event_id=eq." + eventId
        },
        refresh
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "driver_shifts",
          filter: "event_id=eq." + eventId
        },
        refresh
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "incidents",
          filter: "event_id=eq." + eventId
        },
        refresh
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "vehicles",
          filter: "event_id=eq." + eventId
        },
        refresh
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") refresh();
      });

    return () => {
      void client.removeChannel(channel);
    };
  }, [auth.status, auth.user?.id, eventId, queryClient]);

  return children;
}
