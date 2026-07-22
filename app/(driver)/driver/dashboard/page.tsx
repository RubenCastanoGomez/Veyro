import { StatusPill } from "@/components/ui/status-pill";
import { DriverLocationTracker } from "@/features/operations/components/driver-location-tracker";
import { DriverShiftControls } from "@/features/operations/components/driver-shift-controls";
import { DriverTransferActions } from "@/features/operations/components/driver-transfer-actions";
import { IncidentReportForm } from "@/features/operations/components/incident-report-form";
import { TransferStatusPill } from "@/features/operations/components/transfer-status-pill";
import { getDriverDashboardContext } from "@/features/operations/queries";
import { standbyModeLabel, statusLabel } from "@/i18n/labels";
import { getServerDictionary } from "@/i18n/server";
import { translate } from "@/i18n/dictionaries";
import type { IncidentStatus } from "@/types/domain";

function formatDateTime(value: string, locale: string) {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "short",
    timeStyle: "short"
  }).format(new Date(value));
}

function getLocationState(lastUpdatedAt: string | null) {
  if (!lastUpdatedAt) {
    return {
      labelKey: "driver.locationMissing",
      tone: "warning" as const
    };
  }

  const ageMinutes = (Date.now() - new Date(lastUpdatedAt).getTime()) / 60000;

  if (ageMinutes > 20) {
    return {
      labelKey: "driver.locationStale",
      tone: "danger" as const
    };
  }

  return {
    labelKey: "driver.locationActive",
    tone: "ok" as const
  };
}

function formatIncidentType(t: (key: string) => string, type: string) {
  const key = `incidentTypes.${type}`;
  const label = t(key);

  return label === key ? type.replaceAll("_", " ") : label;
}

function getIncidentTone(status: IncidentStatus) {
  if (status === "open") {
    return "danger" as const;
  }

  if (status === "under_review") {
    return "warning" as const;
  }

  return "ok" as const;
}

export default async function DriverDashboardPage() {
  const { dictionary, locale } = await getServerDictionary();
  const t = (key: string) => translate(dictionary, key);
  const {
    currentShift,
    driver,
    event,
    incidents,
    locations,
    transfers,
    vehicle
  } = await getDriverDashboardContext();

  if (!driver) {
    return (
      <div className="grid gap-6">
        <section className="material-elevated rounded-panel p-6">
          <StatusPill tone="warning">{t("coordinator.noEvent")}</StatusPill>
          <h2 className="mt-3 text-2xl font-semibold text-ink">
            {t("driver.noDriverTitle")}
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
            {t("driver.noDriverBody")}
          </p>
        </section>
      </div>
    );
  }

  const activeTransfers = transfers.filter(
    (transfer) =>
      !["completed", "cancelled", "rejected", "no_show"].includes(
        transfer.status
      )
  );
  const currentTransfer = activeTransfers[0] ?? null;
  const upcomingTransfers = activeTransfers.slice(1);
  const locationById = new Map(
    locations.map((location) => [location.id, location])
  );
  const standbyLocation = driver.standby_location_id
    ? locationById.get(driver.standby_location_id)
    : null;
  const locationState = getLocationState(driver.last_location_updated_at);
  const activeIncident =
    incidents.find((incident) => incident.id === driver.active_incident_id) ??
    incidents.find((incident) =>
      ["open", "under_review"].includes(incident.status)
    ) ??
    null;

  return (
    <div className="grid w-full min-w-0 max-w-none gap-5">
      <section className="material-glass-prominent liquid-edge flex flex-col gap-3 rounded-glass p-6 shadow-floating sm:flex-row sm:items-start sm:justify-between">
        <div>
          <StatusPill tone={driver.status === "available" ? "ok" : "info"}>
            {statusLabel(t, driver.status)}
          </StatusPill>
          <h2 className="mt-3 text-2xl font-semibold text-ink">
            {event?.name ?? t("roles.driverTitle")}
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
            {t("driver.dashboardDescription")}
          </p>
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            label: t("operations.status"),
            value: statusLabel(t, driver.status)
          },
          {
            label: t("operations.vehicle"),
            value: vehicle ? `${vehicle.plate}` : "--"
          },
          {
            label: t("driver.currentService"),
            value: currentTransfer ? "1" : "0"
          },
          {
            label: t("driver.upcomingServices"),
            value: String(upcomingTransfers.length)
          },
          {
            label: t("status.standby"),
            value:
              driver.standby_mode === "shuttle_rotation"
                ? "Shuttle"
                : (standbyLocation?.name ?? "--")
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

      <section className="grid gap-4 material-elevated rounded-panel p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-ink">
              {t("map.currentLocation")}
            </h3>
            <p className="mt-1 text-sm text-muted">
              {t("driver.locationDescription")}
            </p>
          </div>
          <StatusPill tone={locationState.tone}>
            {t(locationState.labelKey)}
          </StatusPill>
        </div>

        <dl className="grid gap-3 text-sm sm:grid-cols-3">
          <div>
            <dt className="font-medium text-muted">
              {t("driver.lastUpdated")}
            </dt>
            <dd className="mt-1 text-ink">
              {driver.last_location_updated_at
                ? formatDateTime(driver.last_location_updated_at, locale)
                : "--"}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-muted">{t("driver.latitude")}</dt>
            <dd className="mt-1 text-ink">
              {driver.last_known_latitude ?? "--"}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-muted">{t("driver.longitude")}</dt>
            <dd className="mt-1 text-ink">
              {driver.last_known_longitude ?? "--"}
            </dd>
          </div>
        </dl>

        <DriverLocationTracker driverId={driver.id} eventId={driver.event_id} />
      </section>

      <section className="material-glass-prominent liquid-edge grid gap-4 rounded-glass p-5 shadow-floating">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-ink">
              {t("driver.currentService")}
            </h3>
            <p className="mt-1 text-sm text-muted">
              {t("driver.currentServiceDescription")}
            </p>
          </div>
          {currentTransfer ? (
            <TransferStatusPill status={currentTransfer.status} />
          ) : null}
        </div>

        {currentTransfer ? (
          <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="font-medium text-muted">
                  {t("operations.passenger")}
                </dt>
                <dd className="mt-1 text-ink">
                  {currentTransfer.passenger_reference}
                </dd>
              </div>
              <div>
                <dt className="font-medium text-muted">
                  {t("operations.pickupTime")}
                </dt>
                <dd className="mt-1 text-ink">
                  {formatDateTime(currentTransfer.requested_pickup_at, locale)}
                </dd>
              </div>
              <div>
                <dt className="font-medium text-muted">
                  {t("operations.origin")}
                </dt>
                <dd className="mt-1 text-ink">
                  {locationById.get(currentTransfer.origin_location_id)?.name ??
                    "--"}
                </dd>
              </div>
              <div>
                <dt className="font-medium text-muted">
                  {t("operations.destination")}
                </dt>
                <dd className="mt-1 text-ink">
                  {locationById.get(currentTransfer.destination_location_id)
                    ?.name ?? "--"}
                </dd>
              </div>
              <div>
                <dt className="font-medium text-muted">
                  {t("transfer.passengers")}
                </dt>
                <dd className="mt-1 text-ink">
                  {currentTransfer.passenger_count}
                </dd>
              </div>
              <div>
                <dt className="font-medium text-muted">
                  {t("transfer.luggage")}
                </dt>
                <dd className="mt-1 text-ink">
                  {currentTransfer.luggage_count}
                </dd>
              </div>
              {currentTransfer.is_flight_related ? (
                <div className="sm:col-span-2">
                  <dt className="font-medium text-muted">
                    {t("operations.flight")}
                  </dt>
                  <dd className="mt-1 text-ink">
                    {currentTransfer.flight_number ?? "--"}
                    {currentTransfer.flight_scheduled_arrival
                      ? ` · ${formatDateTime(
                          currentTransfer.flight_scheduled_arrival,
                          locale
                        )}`
                      : ""}
                    {currentTransfer.flight_terminal
                      ? ` · ${t("transfer.terminal")} ${currentTransfer.flight_terminal}`
                      : ""}
                  </dd>
                </div>
              ) : null}
              {currentTransfer.notes ? (
                <div className="sm:col-span-2">
                  <dt className="font-medium text-muted">
                    {t("transfer.serviceNotes")}
                  </dt>
                  <dd className="mt-1 whitespace-pre-wrap break-words rounded-panel border border-action/20 bg-action/8 p-3 leading-6 text-ink">
                    {currentTransfer.notes}
                  </dd>
                </div>
              ) : null}
            </dl>
            <DriverTransferActions transfer={currentTransfer} />
          </div>
        ) : (
          <p className="text-sm text-muted">{t("driver.noCurrentService")}</p>
        )}
      </section>

      <section className="grid gap-4 material-elevated rounded-panel p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-ink">
              {t("roles.incidents")}
            </h3>
            <p className="mt-1 text-sm text-muted">
              {t("driver.incidentDescription")}
            </p>
          </div>
          {activeIncident ? (
            <StatusPill tone={getIncidentTone(activeIncident.status)}>
              {statusLabel(t, activeIncident.status)}
            </StatusPill>
          ) : (
            <StatusPill tone="ok">{t("driver.noActiveIncident")}</StatusPill>
          )}
        </div>

        {activeIncident ? (
          <div className="rounded-panel border border-danger/30 bg-rose-500/10 p-3">
            <p className="text-sm font-semibold text-ink">
              {formatIncidentType(t, activeIncident.type)}
            </p>
            <p className="mt-1 text-sm leading-6 text-muted">
              {activeIncident.description}
            </p>
          </div>
        ) : null}

        <IncidentReportForm
          driverId={driver.id}
          eventId={driver.event_id}
          transferId={currentTransfer?.id ?? null}
        />

        {incidents.length > 0 ? (
          <div className="grid gap-2">
            <p className="text-sm font-medium text-muted">
              {t("driver.latestIncidents")}
            </p>
            {incidents.map((incident) => (
              <div
                className="flex flex-wrap items-center justify-between gap-3 rounded-panel border border-line bg-surface p-3 text-sm"
                key={incident.id}
              >
                <div>
                  <p className="font-medium text-ink">
                    {formatIncidentType(t, incident.type)}
                  </p>
                  <p className="mt-1 text-muted">
                    {formatDateTime(incident.created_at, locale)}
                  </p>
                </div>
                <StatusPill tone={getIncidentTone(incident.status)}>
                  {statusLabel(t, incident.status)}
                </StatusPill>
              </div>
            ))}
          </div>
        ) : null}
      </section>

      <section className="grid gap-4 material-elevated rounded-panel p-4">
        <div>
          <h3 className="text-base font-semibold text-ink">
            {t("driver.shift")}
          </h3>
          <p className="mt-1 text-sm text-muted">
            {t("driver.shiftControlsDescription")}
          </p>
        </div>
        <dl className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className="font-medium text-muted">
              {t("drivers.standbyMode")}
            </dt>
            <dd className="mt-1 text-ink">
              {standbyModeLabel(t, driver.standby_mode)}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-muted">
              {t("drivers.standbyLocation")}
            </dt>
            <dd className="mt-1 text-ink">{standbyLocation?.name ?? "--"}</dd>
          </div>
          <div>
            <dt className="font-medium text-muted">
              {t("drivers.standbyRoute")}
            </dt>
            <dd className="mt-1 text-ink">
              {driver.standby_route_description ?? "--"}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-muted">{t("driver.frequency")}</dt>
            <dd className="mt-1 text-ink">
              {driver.standby_frequency_minutes
                ? `${driver.standby_frequency_minutes} min`
                : "--"}
            </dd>
          </div>
          {driver.standby_instructions ? (
            <div className="sm:col-span-2 lg:col-span-4">
              <dt className="font-medium text-muted">
                {t("drivers.standbyInstructions")}
              </dt>
              <dd className="mt-1 text-ink">{driver.standby_instructions}</dd>
            </div>
          ) : null}
        </dl>
        <DriverShiftControls
          activeTransferCount={activeTransfers.length}
          currentShift={currentShift}
          driver={driver}
          locations={locations}
        />
      </section>

      <section className="material-elevated rounded-panel p-4">
        <h3 className="text-base font-semibold text-ink">
          {t("driver.vehicleAssigned")}
        </h3>
        {vehicle ? (
          <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-4">
            <div>
              <dt className="font-medium text-muted">{t("vehicles.plate")}</dt>
              <dd className="mt-1 text-ink">{vehicle.plate}</dd>
            </div>
            <div>
              <dt className="font-medium text-muted">{t("vehicles.make")}</dt>
              <dd className="mt-1 text-ink">{vehicle.make}</dd>
            </div>
            <div>
              <dt className="font-medium text-muted">{t("vehicles.model")}</dt>
              <dd className="mt-1 text-ink">{vehicle.model}</dd>
            </div>
            <div>
              <dt className="font-medium text-muted">
                {t("vehicles.capacity")}
              </dt>
              <dd className="mt-1 text-ink">{vehicle.capacity}</dd>
            </div>
          </dl>
        ) : (
          <p className="mt-2 text-sm text-muted">
            {t("driver.noVehicleAssigned")}
          </p>
        )}
      </section>

      <section className="material-elevated rounded-panel p-4">
        <h3 className="text-base font-semibold text-ink">
          {t("driver.upcomingServices")}
        </h3>
        {upcomingTransfers.length === 0 ? (
          <p className="mt-2 text-sm text-muted">
            {t("driver.noUpcomingServices")}
          </p>
        ) : (
          <div className="mt-4 grid gap-3">
            {upcomingTransfers.map((transfer) => (
              <article
                className="rounded-panel border border-line bg-surface p-3"
                key={transfer.id}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-medium text-ink">
                      {transfer.passenger_reference}
                    </p>
                    <p className="mt-1 text-sm text-muted">
                      {formatDateTime(transfer.requested_pickup_at, locale)}
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      {locationById.get(transfer.origin_location_id)?.name ??
                        "--"}{" "}
                      →{" "}
                      {locationById.get(transfer.destination_location_id)
                        ?.name ?? "--"}{" "}
                      · {transfer.passenger_count}{" "}
                      {t("operations.passengersShort")} ·{" "}
                      {transfer.luggage_count} {t("operations.bags")}
                    </p>
                    {transfer.is_flight_related ? (
                      <p className="mt-1 text-xs font-medium text-info">
                        {t("operations.flight")}{" "}
                        {transfer.flight_number ?? "--"}
                      </p>
                    ) : null}
                  </div>
                  <TransferStatusPill status={transfer.status} />
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
