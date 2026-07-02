import { Table2 } from "lucide-react";

import { EventSelector } from "@/features/operations/components/event-selector";
import { OperationsOverview } from "@/features/operations/components/operations-overview";
import { getCoordinatorIncidentsContext } from "@/features/operations/queries";
import { translate } from "@/i18n/dictionaries";
import { getServerDictionary } from "@/i18n/server";

type CoordinatorOperationsPageProps = {
  searchParams: Promise<{
    eventId?: string;
  }>;
};

export default async function CoordinatorOperationsPage({
  searchParams
}: CoordinatorOperationsPageProps) {
  const { eventId } = await searchParams;
  const { dictionary } = await getServerDictionary();
  const t = (key: string) => translate(dictionary, key);
  const context = await getCoordinatorIncidentsContext(eventId);

  return (
    <div className="grid gap-6">
      <section className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-line bg-panel shadow-soft">
            <Table2 className="h-5 w-5 text-action" aria-hidden="true" />
          </div>
          <h2 className="text-2xl font-semibold text-ink">
            {t("roles.operations")}
          </h2>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-muted">
            {t("operations.pageDescription")}
          </p>
        </div>
      </section>

      <EventSelector
        basePath="/coordinator/operations"
        events={context.events}
        selectedEventId={context.selectedEvent?.id ?? null}
      />

      <OperationsOverview
        drivers={context.drivers}
        incidents={context.incidents}
        locations={context.locations}
        transfers={context.transfers}
        vehicles={context.vehicles}
      />
    </div>
  );
}
