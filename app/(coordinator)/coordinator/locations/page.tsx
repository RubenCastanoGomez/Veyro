import { EmptyState } from "@/features/operations/components/empty-state";
import { EventSelector } from "@/features/operations/components/event-selector";
import { EventLocationsMap } from "@/features/operations/components/location-map-panel";
import { LocationForm } from "@/features/operations/components/location-form";
import { getCoordinatorTransfersContext } from "@/features/operations/queries";
import { getServerDictionary } from "@/i18n/server";
import { translate } from "@/i18n/dictionaries";

type LocationsPageProps = {
  searchParams: Promise<{
    eventId?: string;
  }>;
};

export default async function CoordinatorLocationsPage({
  searchParams
}: LocationsPageProps) {
  const { eventId } = await searchParams;
  const { dictionary } = await getServerDictionary();
  const context = await getCoordinatorTransfersContext(eventId);
  const t = (key: string) => translate(dictionary, key);

  return (
    <div className="grid min-w-0 gap-6">
      <section className="min-w-0">
        <h2 className="text-2xl font-semibold text-ink">
          {t("locations.title")}
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
          {t("locations.description")}
        </p>
      </section>

      <EventSelector
        basePath="/coordinator/locations"
        events={context.events}
        selectedEventId={context.selectedEvent?.id ?? null}
      />

      {context.selectedEvent ? (
        <>
          <section className="grid min-w-0 gap-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-base font-semibold text-ink">
                {t("locations.available")} · {context.selectedEvent.name}
              </h3>
              <a
                className="inline-flex h-10 items-center rounded-2xl border border-action/50 bg-action/10 px-3 text-sm font-semibold text-action"
                href="#create-location"
              >
                {t("locations.create")}
              </a>
            </div>
            {context.locations.length === 0 ? (
              <div className="grid gap-3">
                <EmptyState
                  description={t("locations.emptyBody")}
                  title={t("locations.emptyTitle")}
                />
                <a
                  className="justify-self-center rounded-2xl border border-action/50 bg-action/10 px-4 py-2 text-sm font-semibold text-action"
                  href="#create-location"
                >
                  {t("locations.createFirst")}
                </a>
              </div>
            ) : (
              <EventLocationsMap
                drivers={context.drivers}
                locations={context.locations}
                transfers={context.transfers}
              />
            )}
          </section>

          <details
            className="material-glass-subtle liquid-edge min-w-0 rounded-glass p-4"
            id="create-location"
          >
            <summary className="cursor-pointer text-base font-semibold text-ink">
              {t("locations.create")}
            </summary>
            <div className="mt-4 min-w-0">
              <LocationForm eventId={context.selectedEvent.id} />
            </div>
          </details>
        </>
      ) : null}
    </div>
  );
}
