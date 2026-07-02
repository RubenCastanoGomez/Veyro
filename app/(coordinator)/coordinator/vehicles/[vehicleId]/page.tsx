import { ArrowLeft, CarFront, MapPinned } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { StatusPill } from "@/components/ui/status-pill";
import { getCoordinatorVehicleDetailsContext } from "@/features/operations/queries";
import { translate } from "@/i18n/dictionaries";
import { statusLabel } from "@/i18n/labels";
import { getServerDictionary } from "@/i18n/server";

type CoordinatorVehicleDetailPageProps = {
  params: Promise<{
    vehicleId: string;
  }>;
};

function formatDateTime(value: string, locale: string) {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "short",
    timeStyle: "short"
  }).format(new Date(value));
}

export default async function CoordinatorVehicleDetailPage({
  params
}: CoordinatorVehicleDetailPageProps) {
  const { vehicleId } = await params;
  const { dictionary, locale } = await getServerDictionary();
  const t = (key: string) => translate(dictionary, key);
  const context = await getCoordinatorVehicleDetailsContext(vehicleId);
  const vehicle = context.vehicle;

  if (!vehicle || !context.selectedEvent) {
    notFound();
  }

  return (
    <div className="grid gap-6">
      <Link
        className="inline-flex items-center gap-2 text-sm font-semibold text-action"
        href="/coordinator/vehicles"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {t("vehicles.backToVehicles")}
      </Link>

      <section className="material-glass-prominent liquid-edge rounded-glass p-6 shadow-floating">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-line bg-panel shadow-soft">
              <CarFront className="h-5 w-5 text-action" aria-hidden="true" />
            </div>
            <h2 className="text-2xl font-semibold text-ink">{vehicle.plate}</h2>
            <p className="mt-2 text-sm leading-6 text-muted">
              {vehicle.make} {vehicle.model} · {vehicle.category}
            </p>
          </div>
          <StatusPill tone={vehicle.status === "available" ? "ok" : "info"}>
            {statusLabel(t, vehicle.status)}
          </StatusPill>
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <div className="material-elevated rounded-panel p-4">
          <h3 className="text-base font-semibold text-ink">
            {t("vehicles.detailsTitle")}
          </h3>
          <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="font-medium text-muted">{t("locations.event")}</dt>
              <dd className="mt-1 text-ink">{context.selectedEvent.name}</dd>
            </div>
            <div>
              <dt className="font-medium text-muted">
                {t("vehicles.capacity")}
              </dt>
              <dd className="mt-1 text-ink">{vehicle.capacity}</dd>
            </div>
            <div>
              <dt className="font-medium text-muted">
                {t("vehicles.currentDriver")}
              </dt>
              <dd className="mt-1 text-ink">
                {context.assignedDriver
                  ? `Driver ${context.assignedDriver.user_id.slice(0, 8)}`
                  : "--"}
              </dd>
            </div>
            <div>
              <dt className="font-medium text-muted">
                {t("vehicles.created")}
              </dt>
              <dd className="mt-1 text-ink">
                {formatDateTime(vehicle.created_at, locale)}
              </dd>
            </div>
          </dl>
        </div>

        <aside className="grid content-start gap-3">
          {context.assignedDriver ? (
            <Link
              className="focus-ring inline-flex h-11 items-center justify-center rounded-2xl border border-line bg-panel px-4 text-sm font-semibold text-ink shadow-soft"
              href={`/coordinator/drivers/${context.assignedDriver.id}`}
            >
              {t("vehicles.openAssignedDriver")}
            </Link>
          ) : null}
          <Link
            className="focus-ring inline-flex h-11 items-center justify-center gap-2 rounded-2xl border border-line bg-panel px-4 text-sm font-semibold text-ink shadow-soft"
            href="/coordinator/live-map"
          >
            <MapPinned className="h-4 w-4 text-action" aria-hidden="true" />
            {t("map.viewInLiveMap")}
          </Link>
        </aside>
      </section>

      <section className="table-surface">
        <div className="border-b border-line px-4 py-3">
          <h3 className="text-base font-semibold text-ink">
            {t("vehicles.vehicleTransfers")}
          </h3>
        </div>
        <table className="w-full border-collapse text-left text-sm">
          <thead className="bg-surface text-muted">
            <tr>
              <th className="px-3 py-2 font-medium">
                {t("operations.passenger")}
              </th>
              <th className="px-3 py-2 font-medium">{t("locations.pickup")}</th>
              <th className="px-3 py-2 font-medium">{t("vehicles.paxBags")}</th>
              <th className="px-3 py-2 font-medium">
                {t("operations.status")}
              </th>
              <th className="px-3 py-2 font-medium">{t("common.details")}</th>
            </tr>
          </thead>
          <tbody>
            {context.transfers.length === 0 ? (
              <tr className="border-t border-line">
                <td className="px-3 py-3 text-muted" colSpan={5}>
                  {t("vehicles.noAssignedTransfers")}
                </td>
              </tr>
            ) : (
              context.transfers.slice(0, 12).map((transfer) => (
                <tr className="border-t border-line" key={transfer.id}>
                  <td className="px-3 py-3 font-medium text-ink">
                    {transfer.passenger_reference}
                  </td>
                  <td className="px-3 py-3 text-muted">
                    {formatDateTime(transfer.requested_pickup_at, locale)}
                  </td>
                  <td className="px-3 py-3 text-muted">
                    {transfer.passenger_count} / {transfer.luggage_count}
                  </td>
                  <td className="px-3 py-3 text-muted">
                    {statusLabel(t, transfer.status)}
                  </td>
                  <td className="px-3 py-3">
                    <Link
                      className="font-semibold text-action"
                      href={`/coordinator/transfers/${transfer.id}`}
                    >
                      {t("locations.open")}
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
