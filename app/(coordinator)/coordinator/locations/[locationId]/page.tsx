import { ArrowLeft, MapPinned, Route } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { StatusPill } from "@/components/ui/status-pill";
import { LocationForm } from "@/features/operations/components/location-form";
import { LocationDetailMap } from "@/features/operations/components/location-map-panel";
import { getCoordinatorLocationDetailsContext } from "@/features/operations/queries";
import { translate } from "@/i18n/dictionaries";
import { locationTypeLabel, statusLabel } from "@/i18n/labels";
import { getServerDictionary } from "@/i18n/server";

type CoordinatorLocationDetailPageProps = {
  params: Promise<{
    locationId: string;
  }>;
};

function formatDateTime(value: string, locale: string) {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "short",
    timeStyle: "short"
  }).format(new Date(value));
}

export default async function CoordinatorLocationDetailPage({
  params
}: CoordinatorLocationDetailPageProps) {
  const { locationId } = await params;
  const { dictionary, locale } = await getServerDictionary();
  const t = (key: string) => translate(dictionary, key);
  const context = await getCoordinatorLocationDetailsContext(locationId);
  const location = context.location;

  if (!location || !context.selectedEvent) {
    notFound();
  }

  return (
    <div className="grid gap-6">
      <Link
        className="inline-flex items-center gap-2 text-sm font-semibold text-action"
        href="/coordinator/locations"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {t("locations.backToLocations")}
      </Link>

      <section className="material-glass-prominent liquid-edge rounded-glass p-6 shadow-floating">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <StatusPill tone={location.is_active ? "ok" : "warning"}>
              {location.is_active ? t("common.active") : t("common.inactive")}
            </StatusPill>
            <h2 className="mt-3 text-2xl font-semibold text-ink">
              {location.name}
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
              {location.address}
            </p>
          </div>
          <StatusPill tone="info">
            {locationTypeLabel(t, location.type)}
          </StatusPill>
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <div className="grid gap-4">
          <LocationDetailMap location={location} />
          <div className="material-elevated rounded-panel p-4">
            <h3 className="text-base font-semibold text-ink">
              {t("locations.detailsTitle")}
            </h3>
            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="font-medium text-muted">
                  {t("locations.event")}
                </dt>
                <dd className="mt-1 text-ink">{context.selectedEvent.name}</dd>
              </div>
              <div>
                <dt className="font-medium text-muted">
                  {t("locations.type")}
                </dt>
                <dd className="mt-1 text-ink">
                  {locationTypeLabel(t, location.type)}
                </dd>
              </div>
              <div>
                <dt className="font-medium text-muted">
                  {t("locations.latitude")}
                </dt>
                <dd className="mt-1 text-ink">{location.latitude}</dd>
              </div>
              <div>
                <dt className="font-medium text-muted">
                  {t("locations.longitude")}
                </dt>
                <dd className="mt-1 text-ink">{location.longitude}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="font-medium text-muted">
                  {t("locations.instructions")}
                </dt>
                <dd className="mt-1 text-ink">
                  {location.instructions ?? "--"}
                </dd>
              </div>
            </dl>
          </div>
        </div>

        <aside className="grid gap-3">
          <Link
            className="focus-ring inline-flex h-11 items-center justify-center gap-2 rounded-2xl border border-line bg-panel px-4 text-sm font-semibold text-ink shadow-soft"
            href="/coordinator/live-map"
          >
            <MapPinned className="h-4 w-4 text-action" aria-hidden="true" />
            {t("locations.viewOnLiveMap")}
          </Link>
          <Link
            className="focus-ring inline-flex h-11 items-center justify-center gap-2 rounded-2xl border border-line bg-panel px-4 text-sm font-semibold text-ink shadow-soft"
            href="/coordinator/operations"
          >
            <Route className="h-4 w-4 text-action" aria-hidden="true" />
            {t("locations.openOperationsBoard")}
          </Link>
        </aside>
      </section>

      <details className="material-glass-subtle liquid-edge rounded-glass p-4">
        <summary className="cursor-pointer text-base font-semibold text-ink">
          {t("locations.edit")}
        </summary>
        <div className="mt-4">
          <LocationForm
            eventId={context.selectedEvent.id}
            initialLocation={location}
          />
        </div>
      </details>

      <section className="table-surface">
        <div className="border-b border-line px-4 py-3">
          <h3 className="text-base font-semibold text-ink">
            {t("locations.relatedTransfersTitle")}
          </h3>
        </div>
        <table className="w-full border-collapse text-left text-sm">
          <thead className="bg-surface text-muted">
            <tr>
              <th className="px-3 py-2 font-medium">
                {t("operations.passenger")}
              </th>
              <th className="px-3 py-2 font-medium">{t("locations.pickup")}</th>
              <th className="px-3 py-2 font-medium">
                {t("operations.status")}
              </th>
              <th className="px-3 py-2 font-medium">{t("common.details")}</th>
            </tr>
          </thead>
          <tbody>
            {context.relatedTransfers.length === 0 ? (
              <tr className="border-t border-line">
                <td className="px-3 py-3 text-muted" colSpan={4}>
                  {t("locations.noRelatedTransfers")}
                </td>
              </tr>
            ) : (
              context.relatedTransfers.slice(0, 12).map((transfer) => (
                <tr className="border-t border-line" key={transfer.id}>
                  <td className="px-3 py-3 font-medium text-ink">
                    {transfer.passenger_reference}
                  </td>
                  <td className="px-3 py-3 text-muted">
                    {formatDateTime(transfer.requested_pickup_at, locale)}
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
