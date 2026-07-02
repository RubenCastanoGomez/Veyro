import { EventSelector } from "@/features/operations/components/event-selector";
import { TransferForm } from "@/features/operations/components/transfer-form";
import { getClientTransferContext } from "@/features/operations/queries";
import { getServerDictionary } from "@/i18n/server";
import { translate } from "@/i18n/dictionaries";

type NewTransferPageProps = {
  searchParams: Promise<{
    eventId?: string;
  }>;
};

export default async function NewTransferPage({
  searchParams
}: NewTransferPageProps) {
  const { eventId } = await searchParams;
  const { dictionary } = await getServerDictionary();
  const t = (key: string) => translate(dictionary, key);
  const context = await getClientTransferContext(eventId);

  return (
    <div className="grid gap-6">
      <section>
        <h2 className="text-2xl font-semibold text-ink">
          {t("roles.newTransfer")}
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
          {t("client.newTransferDescription")}
        </p>
      </section>

      <EventSelector
        basePath="/client/transfers/new"
        events={context.events}
        selectedEventId={context.selectedEvent?.id ?? null}
      />

      {context.selectedEvent ? (
        <TransferForm
          eventId={context.selectedEvent.id}
          locations={context.locations}
        />
      ) : null}
    </div>
  );
}
