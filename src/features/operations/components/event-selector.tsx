import Link from "next/link";

import type { EventRow } from "@/features/operations/types";
import { getServerDictionary } from "@/i18n/server";
import { translate } from "@/i18n/dictionaries";

type EventSelectorProps = {
  basePath: string;
  events: EventRow[];
  selectedEventId: string | null;
};

export async function EventSelector({
  basePath,
  events,
  selectedEventId
}: EventSelectorProps) {
  const { dictionary } = await getServerDictionary();
  const t = (key: string) => translate(dictionary, key);

  if (events.length === 0) {
    return (
      <div className="material-elevated rounded-panel p-4 text-sm text-muted">
        {t("events.emptySelector")}
      </div>
    );
  }

  if (events.length === 1) {
    return (
      <div className="material-glass-subtle liquid-edge inline-flex w-fit items-center gap-2 rounded-2xl px-3 py-2 text-sm font-semibold text-ink">
        <span className="text-muted">{t("coordinator.activeEvent")}</span>
        <span>{events[0]?.name}</span>
      </div>
    );
  }

  return (
    <div className="flex gap-2 overflow-x-auto pb-1">
      {events.map((event) => {
        const isSelected = event.id === selectedEventId;

        return (
          <Link
            className={
              isSelected
                ? "shrink-0 rounded-panel border border-action bg-action/10 px-3 py-2 text-sm font-semibold text-action"
                : "shrink-0 rounded-panel border border-line bg-panel/86 px-3 py-2 text-sm font-medium text-ink"
            }
            href={`${basePath}?eventId=${event.id}`}
            key={event.id}
          >
            {event.name}
          </Link>
        );
      })}
    </div>
  );
}
