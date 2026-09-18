"use client";

import { useEffect, useMemo, useRef, useTransition } from "react";
import { useRouter } from "next/navigation";

import { syncRealtimeAuth } from "@/components/realtime/realtime-auth";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

type RealtimeRefreshProps = {
  eventId?: string | null;
  tables: string[];
};

const eventScopedTables = new Set([
  "driver_shifts",
  "driver_locations",
  "incidents",
  "transfers"
]);

export function RealtimeRefresh({ eventId, tables }: RealtimeRefreshProps) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const refreshTimeoutRef = useRef<number | null>(null);
  const tablesKey = useMemo(() => tables.join(","), [tables]);
  const channelKey = `${tablesKey}:${eventId ?? "global"}`;

  useEffect(() => {
    const tableNames = tablesKey.split(",").filter(Boolean);

    if (tableNames.length === 0) {
      return;
    }

    const supabase = createSupabaseBrowserClient();
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let disposed = false;

    function scheduleRefresh() {
      if (refreshTimeoutRef.current) {
        window.clearTimeout(refreshTimeoutRef.current);
      }

      refreshTimeoutRef.current = window.setTimeout(() => {
        startTransition(() => {
          router.refresh();
        });
      }, 350);
    }

    const {
      data: { subscription: authSubscription }
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.access_token) {
        void supabase.realtime.setAuth(session.access_token);
      }
    });

    async function subscribe() {
      await syncRealtimeAuth(supabase);

      if (disposed) {
        return;
      }

      channel = supabase.channel(`ops-refresh-${channelKey}`);

      for (const table of tableNames) {
        channel.on(
          "postgres_changes",
          {
            event: "*",
            filter:
              eventId && eventScopedTables.has(table)
                ? `event_id=eq.${eventId}`
                : undefined,
            schema: "public",
            table
          },
          scheduleRefresh
        );
      }

      channel.subscribe();
    }

    void subscribe();

    return () => {
      disposed = true;
      authSubscription.unsubscribe();

      if (refreshTimeoutRef.current) {
        window.clearTimeout(refreshTimeoutRef.current);
      }

      if (channel) {
        void supabase.removeChannel(channel);
      }
    };
  }, [channelKey, eventId, router, startTransition, tablesKey]);

  return null;
}
