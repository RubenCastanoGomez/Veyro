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

export default async function ClientHistoryPage() {
  const { dictionary, locale } = await getServerDictionary();
  const t = (key: string) => translate(dictionary, key);
  const context = await getClientTransferContext();
  const locationById = new Map(
    context.locations.map((location) => [location.id, location])
  );

  return (
    <div className="grid gap-6">
      <section>
        <h2 className="text-2xl font-semibold text-ink">
          {t("roles.history")}
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
          {t("client.historyDescription")}
        </p>
      </section>

      <section className="table-surface">
        <table className="w-full border-collapse text-left text-sm">
          <thead className="bg-surface text-muted">
            <tr>
              <th className="px-3 py-2 font-medium">
                {t("operations.passenger")}
              </th>
              <th className="px-3 py-2 font-medium">{t("transfer.route")}</th>
              <th className="px-3 py-2 font-medium">
                {t("operations.pickupTime")}
              </th>
              <th className="px-3 py-2 font-medium">
                {t("operations.passengersShort")} / {t("operations.bags")}
              </th>
              <th className="px-3 py-2 font-medium">
                {t("operations.flight")}
              </th>
              <th className="px-3 py-2 font-medium">
                {t("operations.status")}
              </th>
              <th className="px-3 py-2 font-medium">{t("common.details")}</th>
            </tr>
          </thead>
          <tbody>
            {context.transfers.length === 0 ? (
              <tr className="border-t border-line">
                <td className="px-3 py-3 text-muted" colSpan={7}>
                  {t("client.noTransfersYet")}
                </td>
              </tr>
            ) : (
              context.transfers.map((transfer) => (
                <tr className="border-t border-line" key={transfer.id}>
                  <td className="px-3 py-3 font-medium text-ink">
                    {transfer.passenger_reference}
                  </td>
                  <td className="px-3 py-3 text-muted">
                    {locationById.get(transfer.origin_location_id)?.name ??
                      "--"}{" "}
                    →{" "}
                    {locationById.get(transfer.destination_location_id)?.name ??
                      "--"}
                  </td>
                  <td className="px-3 py-3 text-muted">
                    {formatDateTime(transfer.requested_pickup_at, locale)}
                  </td>
                  <td className="px-3 py-3 text-muted">
                    {transfer.passenger_count} / {transfer.luggage_count}
                  </td>
                  <td className="px-3 py-3 text-muted">
                    {transfer.flight_number ?? "--"}
                  </td>
                  <td className="px-3 py-3">
                    <TransferStatusPill status={transfer.status} />
                  </td>
                  <td className="px-3 py-3">
                    <Link
                      className="font-medium text-action"
                      href={`/client/transfers/${transfer.id}`}
                    >
                      {t("common.details")}
                    </Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </section>
    </div>
  );
}
