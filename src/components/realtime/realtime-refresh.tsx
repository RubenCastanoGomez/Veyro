"use client";

import { useEffect, useMemo, useRef, useTransition } from "react";
import { useRouter } from "next/navigation";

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
    const channel = supabase.channel(`ops-refresh-${channelKey}`);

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

    return () => {
      if (refreshTimeoutRef.current) {
        window.clearTimeout(refreshTimeoutRef.current);
      }

      void supabase.removeChannel(channel);
    };
  }, [channelKey, eventId, router, startTransition, tablesKey]);

  return null;
}
