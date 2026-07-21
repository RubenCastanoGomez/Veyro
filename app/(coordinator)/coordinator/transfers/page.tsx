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

      <section
        className="grid gap-3 xl:hidden"
        data-testid="mobile-transfer-list"
      >
        {filteredTransfers.length === 0 ? (
          <div className="material-elevated rounded-panel p-4 text-sm text-muted">
            {t("transfer.emptyEvent")}
          </div>
        ) : (
          filteredTransfers.map((transfer) => {
            const origin = locationById.get(transfer.origin_location_id);
            const destination = locationById.get(
              transfer.destination_location_id
            );
            const canAssign = [
              "requested",
              "assigning",
              "needs_attention"
            ].includes(transfer.status);
            const detailHref = `/coordinator/transfers/${transfer.id}`;

            return (
              <article
                className="material-elevated grid min-w-0 gap-4 rounded-panel p-4"
                key={transfer.id}
              >
                <div className="flex min-w-0 items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="truncate text-base font-semibold text-ink">
                      {transfer.passenger_reference}
                    </h3>
                    <p className="mt-1 line-clamp-2 text-sm leading-5 text-muted">
                      {origin?.name ?? "--"} → {destination?.name ?? "--"}
                    </p>
                  </div>
                  <div className="shrink-0">
                    <TransferStatusPill status={transfer.status} />
                  </div>
                </div>

                <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-3">
                  <div className="min-w-0">
                    <dt className="font-medium text-muted">
                      {t("operations.pickupTime")}
                    </dt>
                    <dd className="mt-1 text-ink">
                      {formatDateTime(transfer.requested_pickup_at, locale)}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-medium text-muted">
                      {t("operations.passengersShort")}
                    </dt>
                    <dd className="mt-1 text-ink">
                      {transfer.passenger_count}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-medium text-muted">
                      {t("operations.bags")}
                    </dt>
                    <dd className="mt-1 text-ink">{transfer.luggage_count}</dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="font-medium text-muted">
                      {t("operations.flight")}
                    </dt>
                    <dd className="mt-1 truncate text-ink">
                      {transfer.is_flight_related
                        ? (transfer.flight_number ?? t("common.yes"))
                        : "--"}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-medium text-muted">
                      {t("client.driverAssigned")}
                    </dt>
                    <dd className="mt-1 text-ink">
                      {transfer.assigned_driver_id ? t("common.yes") : "--"}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-medium text-muted">
                      {t("transfer.etaPickup")}
                    </dt>
                    <dd className="mt-1 text-ink">
                      {transfer.estimated_pickup_at
                        ? formatDateTime(transfer.estimated_pickup_at, locale)
                        : "--"}
                    </dd>
                  </div>
                </dl>

                <div className="flex flex-wrap gap-2 border-t border-line/70 pt-3">
                  <Link
                    className="focus-ring inline-flex h-11 items-center justify-center rounded-2xl border border-line bg-panel px-4 text-sm font-semibold text-ink shadow-soft"
                    href={detailHref}
                  >
                    {t("common.details")}
                  </Link>
                  {canAssign ? (
                    <Link
                      className="focus-ring inline-flex h-11 items-center justify-center rounded-2xl border border-action/50 bg-action/10 px-4 text-sm font-semibold text-action"
                      href={`${detailHref}#assignment`}
                    >
                      {t("assignment.assignTransfer")}
                    </Link>
                  ) : null}
                  {transfer.status === "needs_attention" ? (
                    <Link
                      className="focus-ring inline-flex h-11 items-center justify-center rounded-2xl border border-danger/40 bg-rose-500/10 px-4 text-sm font-semibold text-danger"
                      href={`${detailHref}#reject-transfer`}
                    >
                      {t("transfer.reject")}
                    </Link>
                  ) : null}
                </div>
              </article>
            );
          })
        )}
      </section>

      <section className="table-surface hidden overflow-x-auto xl:block">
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
