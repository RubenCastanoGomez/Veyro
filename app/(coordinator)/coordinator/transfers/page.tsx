import Link from "next/link";

import { EventSelector } from "@/features/operations/components/event-selector";
import { TransferStatusPill } from "@/features/operations/components/transfer-status-pill";
import { getCoordinatorTransfersContext } from "@/features/operations/queries";
import { getServerDictionary } from "@/i18n/server";
import { translate } from "@/i18n/dictionaries";

type CoordinatorTransfersPageProps = {
  searchParams: Promise<{
    eventId?: string;
    flight?: string;
    review?: string;
    status?: string;
  }>;
};

function formatDateTime(value: string, locale: string) {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "short",
    timeStyle: "short"
  }).format(new Date(value));
}

export default async function CoordinatorTransfersPage({
  searchParams
}: CoordinatorTransfersPageProps) {
  const { eventId, flight, review, status } = await searchParams;
  const { dictionary, locale } = await getServerDictionary();
  const t = (key: string) => translate(dictionary, key);
  const context = await getCoordinatorTransfersContext(eventId);
  const locationById = new Map(
    context.locations.map((location) => [location.id, location])
  );
  const pendingCount = context.transfers.filter((transfer) =>
    ["requested", "assigning", "assigned", "needs_attention"].includes(
      transfer.status
    )
  ).length;
  const filteredTransfers = context.transfers.filter((transfer) => {
    if (flight === "true" && !transfer.is_flight_related) {
      return false;
    }

    if (review === "capacity" && !transfer.requires_capacity_review) {
      return false;
    }

    if (status === "active") {
      return [
        "assigned",
        "confirmed",
        "driver_en_route",
        "driver_arrived",
        "passenger_on_board",
        "in_progress"
      ].includes(transfer.status);
    }

    if (status === "pending") {
      return ["requested", "assigning", "needs_attention"].includes(
        transfer.status
      );
    }

    if (status) {
      return transfer.status === status;
    }

    return true;
  });

  return (
    <div className="grid gap-6">
      <section>
        <h2 className="text-2xl font-semibold text-ink">
          {t("roles.transfers")}
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
          {t("transfer.coordinatorDescription")}
        </p>
      </section>

      <EventSelector
        basePath="/coordinator/transfers"
        events={context.events}
        selectedEventId={context.selectedEvent?.id ?? null}
      />

      <section className="grid gap-3 sm:grid-cols-3">
        {[
          { label: t("common.all"), value: String(context.transfers.length) },
          { label: t("common.pending"), value: String(pendingCount) },
          {
            label: t("common.completed"),
            value: String(
              context.transfers.filter((item) => item.status === "completed")
                .length
            )
          }
        ].map((metric) => (
          <div
            className="material-elevated rounded-panel p-4"
            key={metric.label}
          >
            <p className="text-sm font-medium text-muted">{metric.label}</p>
            <p className="mt-3 text-2xl font-semibold text-ink">
              {metric.value}
            </p>
          </div>
        ))}
      </section>

      <section className="material-glass-subtle liquid-edge flex flex-wrap gap-2 rounded-panel p-3">
        {[
          { href: "/coordinator/transfers", label: t("common.all") },
          {
            href: "/coordinator/transfers?status=active",
            label: t("common.active")
          },
          {
            href: "/coordinator/transfers?status=pending",
            label: t("common.pending")
          },
          {
            href: "/coordinator/transfers?flight=true",
            label: t("transfer.flights")
          },
          {
            href: "/coordinator/transfers?review=capacity",
            label: t("operations.capacityReview")
          }
        ].map((item) => (
          <Link
            className="focus-ring rounded-full border border-line bg-panel px-3 py-2 text-xs font-semibold text-ink shadow-soft hover:border-action/50 hover:text-action"
            href={item.href}
            key={item.href}
          >
            {item.label}
          </Link>
        ))}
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
                {t("operations.passengersShort")}
              </th>
              <th className="px-3 py-2 font-medium">{t("operations.bags")}</th>
              <th className="px-3 py-2 font-medium">
                {t("operations.flight")}
              </th>
              <th className="px-3 py-2 font-medium">{t("transfer.review")}</th>
              <th className="px-3 py-2 font-medium">
                {t("operations.status")}
              </th>
              <th className="px-3 py-2 font-medium">{t("roles.client")}</th>
            </tr>
          </thead>
          <tbody>
            {filteredTransfers.length === 0 ? (
              <tr className="border-t border-line">
                <td className="px-3 py-3 text-muted" colSpan={9}>
                  {t("transfer.emptyEvent")}
                </td>
              </tr>
            ) : (
              filteredTransfers.map((transfer) => {
                const origin = locationById.get(transfer.origin_location_id);
                const destination = locationById.get(
                  transfer.destination_location_id
                );

                return (
                  <tr className="border-t border-line" key={transfer.id}>
                    <td className="px-3 py-3 font-medium text-ink">
                      {transfer.passenger_reference}
                    </td>
                    <td className="px-3 py-3 text-muted">
                      {origin?.name ?? "--"} → {destination?.name ?? "--"}
                    </td>
                    <td className="px-3 py-3 text-muted">
                      {formatDateTime(transfer.requested_pickup_at, locale)}
                    </td>
                    <td className="px-3 py-3 text-muted">
                      {transfer.passenger_count}
                    </td>
                    <td className="px-3 py-3 text-muted">
                      {transfer.luggage_count}
                    </td>
                    <td className="px-3 py-3 text-muted">
                      {transfer.is_flight_related
                        ? (transfer.flight_number ?? t("common.yes"))
                        : "--"}
                    </td>
                    <td className="px-3 py-3">
                      {transfer.requires_capacity_review ? (
                        <span className="font-semibold text-warning">
                          {t("vehicles.capacity")}
                        </span>
                      ) : (
                        <span className="text-muted">--</span>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <TransferStatusPill status={transfer.status} />
                    </td>
                    <td className="px-3 py-3">
                      <Link
                        className="font-medium text-action"
                        href={`/coordinator/transfers/${transfer.id}`}
                      >
                        {t("common.details")}
                      </Link>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </section>
    </div>
  );
}
