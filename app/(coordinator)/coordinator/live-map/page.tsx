import { CarFront, Clock, LocateFixed, Navigation, Route } from "lucide-react";
import Link from "next/link";

import { MetricCard } from "@/components/ui/metric-card";
import { PageHeader } from "@/components/ui/page-header";
import { StatusPill } from "@/components/ui/status-pill";
import { EventSelector } from "@/features/operations/components/event-selector";
import { LiveMapView } from "@/features/operations/components/live-map-view";
import { TransferStatusPill } from "@/features/operations/components/transfer-status-pill";
import { buildLiveMapModel } from "@/features/operations/live-map";
import { getMapProviderStatus } from "@/features/operations/map-provider";
import { getCoordinatorLiveMapContext } from "@/features/operations/queries";
import { getServerDictionary } from "@/i18n/server";
import { translate } from "@/i18n/dictionaries";

type LiveMapPageProps = {
  searchParams: Promise<{
    eventId?: string;
  }>;
};

function formatDateTime(value: string, locale: string) {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "short",
    timeStyle: "short"
  }).format(new Date(value));
}

export default async function CoordinatorLiveMapPage({
  searchParams
}: LiveMapPageProps) {
  const { eventId } = await searchParams;
  const { dictionary, locale } = await getServerDictionary();
  const t = (key: string) => translate(dictionary, key);
  const context = await getCoordinatorLiveMapContext(eventId);
  const activeShiftDriverIds = new Set(
    context.activeShifts.map((shift) => shift.driver_id)
  );
  const model = buildLiveMapModel({
    drivers: context.drivers.map((driver) => ({
      assignedVehicleId: driver.assigned_vehicle_id,
      hasActiveShift: activeShiftDriverIds.has(driver.id),
      id: driver.id,
      lastKnownLatitude: driver.last_known_latitude,
      lastKnownLongitude: driver.last_known_longitude,
      lastLocationUpdatedAt: driver.last_location_updated_at,
      status: driver.status,
      userId: driver.user_id
    })),
    locations: context.locations.map((location) => ({
      id: location.id,
      latitude: Number(location.latitude),
      longitude: Number(location.longitude),
      name: location.name,
      type: location.type
    })),
    transfers: context.transfers.map((transfer) => ({
      assignedDriverId: transfer.assigned_driver_id,
      assignedVehicleId: transfer.assigned_vehicle_id,
      destinationLocationId: transfer.destination_location_id,
      estimatedArrivalAt: transfer.estimated_arrival_at,
      estimatedPickupAt: transfer.estimated_pickup_at,
      id: transfer.id,
      originLocationId: transfer.origin_location_id,
      passengerReference: transfer.passenger_reference,
      priority: transfer.priority,
      requestedPickupAt: transfer.requested_pickup_at,
      status: transfer.status
    })),
    vehicles: context.vehicles.map((vehicle) => ({
      id: vehicle.id,
      label: `${vehicle.plate} · ${vehicle.make} ${vehicle.model}`,
      plate: vehicle.plate,
      status: vehicle.status
    }))
  });
  const providerStatus = getMapProviderStatus();
  const activeDrivers = model.drivers.length;

  return (
    <div className="grid gap-6">
      <PageHeader
        actions={
          <Link
            className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl border border-action/80 bg-action px-4 text-sm font-medium text-action-foreground shadow-glow"
            href="/coordinator/drivers"
          >
            {t("roles.drivers")}
            <Navigation className="h-4 w-4" aria-hidden="true" />
          </Link>
        }
        eyebrow={
          <StatusPill tone={model.staleDrivers > 0 ? "warning" : "ok"}>
            {providerStatus.status === "ready"
              ? model.staleDrivers > 0
                ? t("map.pendingLocations")
                : t("map.activeMap")
              : t("map.providerPending")}
          </StatusPill>
        }
        subtitle={t("map.liveMapSubtitle")}
        title={t("roles.liveMap")}
      />

      <EventSelector
        basePath="/coordinator/live-map"
        events={context.events}
        selectedEventId={context.selectedEvent?.id ?? null}
      />

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          icon={<CarFront className="h-4 w-4" aria-hidden="true" />}
          label={t("map.activeDrivers")}
          value={String(activeDrivers)}
        />
        <MetricCard
          icon={<LocateFixed className="h-4 w-4" aria-hidden="true" />}
          label={t("map.onMap")}
          tone="ok"
          value={String(model.driverMarkers.length)}
        />
        <MetricCard
          icon={<Clock className="h-4 w-4" aria-hidden="true" />}
          label={t("driver.locationMissing")}
          tone={model.driversWithoutLocation > 0 ? "warning" : "ok"}
          value={String(model.driversWithoutLocation)}
        />
        <MetricCard
          icon={<Route className="h-4 w-4" aria-hidden="true" />}
          label={t("operations.activeTransfers")}
          tone="info"
          value={String(model.activeTransfers.length)}
        />
      </section>

      <LiveMapView model={model} providerStatus={providerStatus} />

      <section className="table-surface">
        <div className="flex items-center justify-between gap-3 border-b border-line/60 px-4 py-3">
          <h3 className="text-base font-semibold text-ink">
            {t("operations.activeTransfers")}
          </h3>
          <StatusPill tone="info">{model.activeTransfers.length}</StatusPill>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead className="bg-surface/70 text-muted">
              <tr>
                <th className="px-3 py-2 font-medium">
                  {t("operations.passenger")}
                </th>
                <th className="px-3 py-2 font-medium">{t("transfer.route")}</th>
                <th className="px-3 py-2 font-medium">
                  {t("operations.pickupTime")}
                </th>
                <th className="px-3 py-2 font-medium">{t("operations.eta")}</th>
                <th className="px-3 py-2 font-medium">{t("map.distance")}</th>
                <th className="px-3 py-2 font-medium">
                  {t("operations.driver")}
                </th>
                <th className="px-3 py-2 font-medium">
                  {t("operations.status")}
                </th>
              </tr>
            </thead>
            <tbody>
              {model.activeTransfers.length === 0 ? (
                <tr className="border-t border-line/60">
                  <td className="px-3 py-3 text-muted" colSpan={7}>
                    {t("map.noActiveTransfers")}
                  </td>
                </tr>
              ) : (
                model.activeTransfers.map((transfer) => (
                  <tr className="border-t border-line/60" key={transfer.id}>
                    <td className="px-3 py-3 font-medium text-ink">
                      {transfer.passengerReference}
                    </td>
                    <td className="px-3 py-3 text-muted">
                      {transfer.originName} → {transfer.destinationName}
                    </td>
                    <td className="px-3 py-3 text-muted">
                      {formatDateTime(transfer.requestedPickupAt, locale)}
                    </td>
                    <td className="px-3 py-3 text-muted">
                      {transfer.etaLabel}
                    </td>
                    <td className="px-3 py-3 text-muted">
                      {transfer.distanceLabel}
                    </td>
                    <td className="px-3 py-3 text-muted">
                      {transfer.driverLabel}
                      <span className="block text-xs text-muted">
                        {transfer.vehicleLabel}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <TransferStatusPill status={transfer.status} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
