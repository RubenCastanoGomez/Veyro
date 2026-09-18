import Link from "next/link";

import { TransferStatusPill } from "@/features/operations/components/transfer-status-pill";
import { getClientTransferContext } from "@/features/operations/queries";
import { getServerDictionary } from "@/i18n/server";
import { translate } from "@/i18n/dictionaries";

function formatDateTime(value: string, locale: string) {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "short",
    timeStyle: "short"
  }).format(new Date(value));
}

export default async function ClientActiveTransferPage() {
  const { dictionary, locale } = await getServerDictionary();
  const t = (key: string) => translate(dictionary, key);
  const context = await getClientTransferContext();
  const activeTransfers = context.transfers.filter(
    (transfer) =>
      !["completed", "cancelled", "rejected", "no_show"].includes(
        transfer.status
      )
  );
  const locationById = new Map(
    context.locations.map((location) => [location.id, location])
  );

  return (
    <div className="grid gap-6">
      <section className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-2xl font-semibold text-ink">
            {t("client.activeTransfer")}
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
            {t("client.activeDescription")}
          </p>
        </div>
        <Link
          className="inline-flex h-11 items-center justify-center rounded-panel border border-action bg-action px-4 text-sm font-medium text-action-foreground shadow-soft"
          href="/client/transfers/new"
        >
          {t("roles.newTransfer")}
        </Link>
      </section>

      <section className="grid gap-3">
        {activeTransfers.length === 0 ? (
          <div className="rounded-panel border border-line bg-panel/86 p-6 text-sm text-muted shadow-soft">
            {t("client.noActiveTransfers")}
          </div>
        ) : (
          activeTransfers.map((transfer) => (
            <article
              className="material-elevated rounded-panel p-4"
              key={transfer.id}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-semibold text-ink">
                    {transfer.passenger_reference}
                  </h3>
                  <p className="mt-1 text-sm text-muted">
                    {formatDateTime(transfer.requested_pickup_at, locale)}
                  </p>
                  <p className="mt-1 text-xs text-muted">
                    {locationById.get(transfer.origin_location_id)?.name ??
                      "--"}{" "}
                    →{" "}
                    {locationById.get(transfer.destination_location_id)?.name ??
                      "--"}{" "}
                    · {transfer.passenger_count}{" "}
                    {t("operations.passengersShort")} · {transfer.luggage_count}{" "}
                    {t("operations.bags")}
                  </p>
                  {transfer.is_flight_related ? (
                    <p className="mt-1 text-xs font-medium text-info">
                      {t("operations.flight")} {transfer.flight_number ?? "--"}
                    </p>
                  ) : null}
                </div>
                <TransferStatusPill status={transfer.status} />
              </div>
              <Link
                className="mt-4 inline-flex text-sm font-medium text-action"
                href={`/client/transfers/${transfer.id}`}
              >
                {t("common.details")}
              </Link>
            </article>
          ))
        )}
      </section>
    </div>
  );
}
