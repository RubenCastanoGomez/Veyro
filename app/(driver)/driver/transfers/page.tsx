import Link from "next/link";

import { StatusPill } from "@/components/ui/status-pill";
import { TransferStatusPill } from "@/features/operations/components/transfer-status-pill";
import { getDriverDashboardContext } from "@/features/operations/queries";
import type { TransferRow } from "@/features/operations/types";
import { priorityLabel } from "@/i18n/labels";
import { getServerDictionary } from "@/i18n/server";
import { translate, type Dictionary } from "@/i18n/dictionaries";

function formatDateTime(value: string | null, locale: string) {
  return value
    ? new Intl.DateTimeFormat(locale, {
        dateStyle: "short",
        timeStyle: "short"
      }).format(new Date(value))
    : "--";
}

function TransferCard({
  dictionary,
  locale,
  transfer,
  vehicleLabel,
  locationById
}: {
  dictionary: Dictionary;
  locale: string;
  locationById: Map<string, { name: string }>;
  transfer: TransferRow;
  vehicleLabel: string;
}) {
  const t = (key: string) => translate(dictionary, key);
  const origin = locationById.get(transfer.origin_location_id);
  const destination = locationById.get(transfer.destination_location_id);

  return (
    <article className="material-elevated rounded-panel p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-semibold text-ink">
            {transfer.passenger_reference}
          </p>
          <p className="mt-1 text-sm text-muted">
            {origin?.name ?? "--"} → {destination?.name ?? "--"}
          </p>
          <p className="mt-1 text-xs font-medium text-muted">
            {formatDateTime(transfer.requested_pickup_at, locale)}
          </p>
        </div>
        <TransferStatusPill status={transfer.status} />
      </div>
      <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <dt className="font-medium text-muted">{t("transfer.passengers")}</dt>
          <dd className="mt-1 text-ink">{transfer.passenger_count}</dd>
        </div>
        <div>
          <dt className="font-medium text-muted">{t("transfer.luggage")}</dt>
          <dd className="mt-1 text-ink">{transfer.luggage_count}</dd>
        </div>
        <div>
          <dt className="font-medium text-muted">{t("operations.vehicle")}</dt>
          <dd className="mt-1 text-ink">{vehicleLabel}</dd>
        </div>
        <div>
          <dt className="font-medium text-muted">{t("transfer.priority")}</dt>
          <dd className="mt-1 text-ink">
            {priorityLabel(t, transfer.priority)}
          </dd>
        </div>
        {transfer.is_flight_related ? (
          <div className="sm:col-span-2 lg:col-span-4">
            <dt className="font-medium text-muted">{t("operations.flight")}</dt>
            <dd className="mt-1 text-ink">
              {transfer.flight_number ?? "--"}
              {transfer.flight_scheduled_arrival
                ? ` · ${formatDateTime(
                    transfer.flight_scheduled_arrival,
                    locale
                  )}`
                : ""}
              {transfer.flight_terminal
                ? ` · ${t("transfer.terminal")} ${transfer.flight_terminal}`
                : ""}
            </dd>
          </div>
        ) : null}
        {transfer.notes ? (
          <div className="sm:col-span-2 lg:col-span-4">
            <dt className="font-medium text-muted">
              {t("transfer.serviceNotes")}
            </dt>
            <dd className="mt-1 whitespace-pre-wrap break-words rounded-panel border border-action/20 bg-action/8 p-3 leading-6 text-ink">
              {transfer.notes}
            </dd>
          </div>
        ) : null}
      </dl>
    </article>
  );
}

export default async function DriverTransfersPage() {
  const { dictionary, locale } = await getServerDictionary();
  const t = (key: string) => translate(dictionary, key);
  const { driver, locations, transfers, vehicle } =
    await getDriverDashboardContext();

  if (!driver) {
    return (
      <div className="material-elevated rounded-panel p-6">
        <StatusPill tone="warning">{t("driver.noDriverShort")}</StatusPill>
        <h2 className="mt-3 text-2xl font-semibold text-ink">
          {t("driver.noDriverTitle")}
        </h2>
      </div>
    );
  }

  const locationById = new Map(
    locations.map((location) => [location.id, { name: location.name }])
  );
  const vehicleLabel = vehicle
    ? `${vehicle.plate} · ${vehicle.make} ${vehicle.model}`
    : "--";
  const current = transfers.filter((transfer) =>
    [
      "assigned",
      "confirmed",
      "driver_en_route",
      "driver_arrived",
      "passenger_on_board",
      "in_progress"
    ].includes(transfer.status)
  );
  const upcoming = transfers.filter((transfer) =>
    ["requested", "assigning"].includes(transfer.status)
  );
  const completed = transfers.filter((transfer) =>
    ["completed", "cancelled", "rejected", "no_show"].includes(transfer.status)
  );

  return (
    <div className="grid gap-6">
      <section className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-2xl font-semibold text-ink">
            {t("driver.assignedTransfers")}
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
            {t("driver.transfersDescription")}
          </p>
        </div>
        <Link
          className="inline-flex h-11 items-center justify-center rounded-2xl border border-line/70 bg-panel/80 px-4 text-sm font-semibold text-ink shadow-soft"
          href="/driver/dashboard"
        >
          Dashboard
        </Link>
      </section>

      {[
        [t("driver.currentService"), current],
        [t("driver.upcomingServices"), upcoming],
        [t("driver.completedCancelled"), completed]
      ].map(([label, items]) => (
        <section className="grid gap-3" key={label as string}>
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-base font-semibold text-ink">
              {label as string}
            </h3>
            <StatusPill tone="info">
              {(items as TransferRow[]).length}
            </StatusPill>
          </div>
          {(items as TransferRow[]).length === 0 ? (
            <p className="material-elevated rounded-panel p-4 text-sm text-muted">
              {t("driver.noTransfersInSection")}
            </p>
          ) : (
            <div className="grid gap-3">
              {(items as TransferRow[]).map((transfer) => (
                <TransferCard
                  dictionary={dictionary}
                  key={transfer.id}
                  locale={locale}
                  locationById={locationById}
                  transfer={transfer}
                  vehicleLabel={vehicleLabel}
                />
              ))}
            </div>
          )}
        </section>
      ))}
    </div>
  );
}
