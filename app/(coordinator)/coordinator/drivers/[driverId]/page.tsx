import { ArrowLeft, ExternalLink, Map as MapIcon, Siren } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { StatusPill } from "@/components/ui/status-pill";
import { DriverAssignmentForm } from "@/features/operations/components/driver-assignment-form";
import { DriverLocationMap } from "@/features/operations/components/location-map-panel";
import { TransferStatusPill } from "@/features/operations/components/transfer-status-pill";
import { getCoordinatorDriverDetailsContext } from "@/features/operations/queries";
import { translate } from "@/i18n/dictionaries";
import { statusLabel } from "@/i18n/labels";
import { getServerDictionary } from "@/i18n/server";

type DriverDetailsPageProps = {
  params: Promise<{
    driverId: string;
  }>;
};

function shortId(value: string) {
  return `${value.slice(0, 8)}...`;
}

function formatDateTime(value: string | null, locale: string) {
  return value
    ? new Intl.DateTimeFormat(locale, {
        dateStyle: "short",
        timeStyle: "short"
      }).format(new Date(value))
    : "--";
}

export default async function CoordinatorDriverDetailsPage({
  params
}: DriverDetailsPageProps) {
  const { driverId } = await params;
  const { dictionary, locale } = await getServerDictionary();
  const t = (key: string) => translate(dictionary, key);
  const context = await getCoordinatorDriverDetailsContext(driverId);

  if (!context.driver || !context.selectedEvent) {
    notFound();
  }

  const vehicle = context.driver.assigned_vehicle_id
    ? (context.vehicles.find(
        (item) => item.id === context.driver?.assigned_vehicle_id
      ) ?? null)
    : null;
  const standby = context.driver.standby_location_id
    ? (context.locations.find(
        (item) => item.id === context.driver?.standby_location_id
      ) ?? null)
    : null;
  const activeTransfers = context.transfers.filter(
    (transfer) =>
      !["completed", "cancelled", "rejected", "no_show"].includes(
        transfer.status
      )
  );
  const completedTransfers = context.transfers.filter(
    (transfer) => transfer.status === "completed"
  );
  const currentTransfer = activeTransfers[0] ?? null;
  const locationById = new Map(
    context.locations.map((location) => [location.id, location])
  );

  return (
    <div className="grid gap-6">
      <section className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Link
            className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-action"
            href="/coordinator/drivers"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            {t("roles.drivers")}
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <StatusPill
              tone={context.driver.status === "available" ? "ok" : "info"}
            >
              {statusLabel(t, context.driver.status)}
            </StatusPill>
            {context.driver.active_incident_id ? (
              <StatusPill tone="danger">
                {t("driver.activeIncident")}
              </StatusPill>
            ) : null}
          </div>
          <h2 className="mt-3 text-3xl font-semibold text-ink">
            Driver {shortId(context.driver.user_id)}
          </h2>
          <p className="mt-2 text-sm leading-6 text-muted">
            {context.selectedEvent.name}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl border border-line/70 bg-panel/80 px-4 text-sm font-semibold text-ink shadow-soft"
            href={`/coordinator/live-map?eventId=${context.selectedEvent.id}`}
          >
            <MapIcon className="h-4 w-4" aria-hidden="true" />
            {t("map.viewInLiveMap")}
          </Link>
          {currentTransfer ? (
            <Link
              className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl border border-action/70 bg-action px-4 text-sm font-semibold text-action-foreground shadow-glow"
              href={`/coordinator/transfers/${currentTransfer.id}`}
            >
              {t("map.currentTransfer")}
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
            </Link>
          ) : null}
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-[1fr_360px]">
        <div className="grid gap-4">
          <article className="material-elevated rounded-panel p-4">
            <h3 className="text-base font-semibold text-ink">
              {t("drivers.operationalInfo")}
            </h3>
            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="font-medium text-muted">
                  {t("operations.vehicle")}
                </dt>
                <dd className="mt-1 text-ink">
                  {vehicle
                    ? `${vehicle.plate} · ${vehicle.make} ${vehicle.model}`
                    : "--"}
                </dd>
              </div>
              <div>
                <dt className="font-medium text-muted">{t("drivers.plate")}</dt>
                <dd className="mt-1 text-ink">{vehicle?.plate ?? "--"}</dd>
              </div>
              <div>
                <dt className="font-medium text-muted">
                  {t("drivers.shiftWindow")}
                </dt>
                <dd className="mt-1 text-ink">
                  {formatDateTime(context.driver.shift_started_at, locale)} →{" "}
                  {formatDateTime(context.driver.shift_ends_at, locale)}
                </dd>
              </div>
              <div>
                <dt className="font-medium text-muted">
                  {t("drivers.standbyLocation")}
                </dt>
                <dd className="mt-1 text-ink">{standby?.name ?? "--"}</dd>
              </div>
              <div>
                <dt className="font-medium text-muted">
                  {t("drivers.currentLocation")}
                </dt>
                <dd className="mt-1 text-ink">
                  {context.driver.last_known_latitude !== null &&
                  context.driver.last_known_longitude !== null
                    ? `${context.driver.last_known_latitude}, ${context.driver.last_known_longitude}`
                    : "--"}
                </dd>
              </div>
              <div>
                <dt className="font-medium text-muted">
                  {t("driver.lastUpdated")}
                </dt>
                <dd className="mt-1 text-ink">
                  {formatDateTime(
                    context.driver.last_location_updated_at,
                    locale
                  )}
                </dd>
              </div>
            </dl>
          </article>

          <DriverLocationMap
            currentTransfer={currentTransfer}
            driver={context.driver}
            locations={context.locations}
            standby={standby}
            vehicle={vehicle}
          />

          <article className="material-elevated rounded-panel p-4">
            <h3 className="text-base font-semibold text-ink">
              {t("drivers.assignedTransfers")}
            </h3>
            <div className="mt-4 grid gap-3">
              {context.transfers.length === 0 ? (
                <p className="text-sm text-muted">
                  {t("drivers.noAssignedTransfers")}
                </p>
              ) : (
                context.transfers.map((transfer) => {
                  const origin = locationById.get(transfer.origin_location_id);
                  const destination = locationById.get(
                    transfer.destination_location_id
                  );

                  return (
                    <Link
                      className="rounded-2xl border border-line/70 bg-panel/70 p-3 shadow-soft"
                      href={`/coordinator/transfers/${transfer.id}`}
                      key={transfer.id}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className="font-semibold text-ink">
                            {transfer.passenger_reference}
                          </p>
                          <p className="mt-1 text-sm text-muted">
                            {origin?.name ?? "--"} → {destination?.name ?? "--"}
                          </p>
                          <p className="mt-1 text-xs font-medium text-muted">
                            {formatDateTime(
                              transfer.requested_pickup_at,
                              locale
                            )}
                          </p>
                        </div>
                        <TransferStatusPill status={transfer.status} />
                      </div>
                    </Link>
                  );
                })
              )}
            </div>
          </article>
        </div>

        <aside className="grid gap-4">
          <section className="material-glass-subtle liquid-edge rounded-glass p-4">
            <h3 className="text-base font-semibold text-ink">
              {t("drivers.changeAssignment")}
            </h3>
            <div className="mt-4">
              <DriverAssignmentForm
                driver={context.driver}
                eventId={context.selectedEvent.id}
                locations={context.locations}
                vehicles={context.vehicles}
              />
            </div>
          </section>

          <section className="material-elevated rounded-panel p-4">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-base font-semibold text-ink">
                {t("roles.incidents")}
              </h3>
              <StatusPill
                tone={context.incidents.length > 0 ? "warning" : "ok"}
              >
                {context.incidents.length}
              </StatusPill>
            </div>
            <div className="mt-4 grid gap-3">
              {context.incidents.length === 0 ? (
                <p className="text-sm text-muted">
                  {t("drivers.noDriverIncidents")}
                </p>
              ) : (
                context.incidents.map((incident) => (
                  <article
                    className="rounded-2xl border border-line/70 bg-panel/70 p-3"
                    key={incident.id}
                  >
                    <div className="flex items-center gap-2">
                      <Siren className="h-4 w-4 text-warning" />
                      <p className="font-semibold text-ink">
                        {t(`incidentTypes.${incident.type}`)}
                      </p>
                    </div>
                    <p className="mt-1 text-sm leading-6 text-muted">
                      {incident.description}
                    </p>
                    <StatusPill
                      tone={
                        incident.status === "open"
                          ? "danger"
                          : incident.status === "under_review"
                            ? "warning"
                            : "ok"
                      }
                    >
                      {statusLabel(t, incident.status)}
                    </StatusPill>
                  </article>
                ))
              )}
            </div>
          </section>

          <section className="material-elevated rounded-panel p-4">
            <h3 className="text-base font-semibold text-ink">
              {t("drivers.quickSummary")}
            </h3>
            <dl className="mt-4 grid gap-3 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-muted">{t("drivers.currentUpcoming")}</dt>
                <dd className="font-medium text-ink">
                  {activeTransfers.length}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">{t("drivers.completed")}</dt>
                <dd className="font-medium text-ink">
                  {completedTransfers.length}
                </dd>
              </div>
            </dl>
          </section>
        </aside>
      </section>
    </div>
  );
}
