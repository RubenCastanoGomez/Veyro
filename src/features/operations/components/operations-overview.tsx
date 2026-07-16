"use client";

import { AlertTriangle, ArrowUpDown, MapPinned, Search } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

import { StatusPill } from "@/components/ui/status-pill";
import { useI18n, useT } from "@/i18n/client";
import { statusLabel } from "@/i18n/labels";
import { cn } from "@/lib/utils/cn";
import type { TransferStatus } from "@/types/domain";

import type {
  DriverRow,
  IncidentRow,
  LocationRow,
  TransferRow,
  VehicleRow
} from "../types";

type OperationsOverviewProps = {
  drivers: DriverRow[];
  incidents: IncidentRow[];
  locations: LocationRow[];
  transfers: TransferRow[];
  vehicles: VehicleRow[];
};

type StatusFilter = "active" | "attention" | "pending";
type SortMode = "driver" | "eta" | "passenger" | "pickup";

const activeStatuses: TransferStatus[] = [
  "assigned",
  "confirmed",
  "driver_en_route",
  "driver_arrived",
  "passenger_on_board",
  "in_progress"
];

const pendingStatuses: TransferStatus[] = ["requested", "assigning"];
function formatDateTime(value: string | null, locale: string) {
  if (!value) {
    return "--";
  }

  return new Intl.DateTimeFormat(locale, {
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    month: "short"
  }).format(new Date(value));
}

function formatTime(value: string | null, locale: string) {
  if (!value) {
    return "--";
  }

  return new Intl.DateTimeFormat(locale, {
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(value));
}

function transferTone(status: TransferStatus) {
  if (["completed"].includes(status)) {
    return "ok" as const;
  }

  if (
    ["needs_attention", "no_show", "cancelled", "rejected"].includes(status)
  ) {
    return "danger" as const;
  }

  if (["requested", "assigning"].includes(status)) {
    return "warning" as const;
  }

  return "info" as const;
}

function matchesStatusFilter(transfer: TransferRow, filter: StatusFilter) {
  if (filter === "active") {
    return activeStatuses.includes(transfer.status);
  }

  if (filter === "pending") {
    return pendingStatuses.includes(transfer.status);
  }

  return (
    transfer.status === "needs_attention" || transfer.requires_capacity_review
  );
}

function isDelayed(transfer: TransferRow) {
  if (!transfer.estimated_pickup_at) {
    return false;
  }

  const requested = new Date(transfer.requested_pickup_at).getTime();
  const estimated = new Date(transfer.estimated_pickup_at).getTime();

  return estimated - requested > 5 * 60 * 1000;
}

export function OperationsOverview({
  drivers,
  incidents,
  locations,
  transfers,
  vehicles
}: OperationsOverviewProps) {
  const t = useT();
  const { locale } = useI18n();
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("active");
  const [sortMode, setSortMode] = useState<SortMode>("pickup");

  const driverById = useMemo(
    () => new Map(drivers.map((driver) => [driver.id, driver])),
    [drivers]
  );
  const vehicleById = useMemo(
    () => new Map(vehicles.map((vehicle) => [vehicle.id, vehicle])),
    [vehicles]
  );
  const locationById = useMemo(
    () => new Map(locations.map((location) => [location.id, location])),
    [locations]
  );
  const incidentByTransferId = useMemo(
    () =>
      new Map(
        incidents
          .filter(
            (incident) => incident.transfer_id && incident.status !== "resolved"
          )
          .map((incident) => [incident.transfer_id ?? "", incident])
      ),
    [incidents]
  );

  const rows = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    return transfers
      .filter((transfer) => matchesStatusFilter(transfer, statusFilter))
      .filter((transfer) => {
        if (!normalizedQuery) {
          return true;
        }

        const driver = transfer.assigned_driver_id
          ? driverById.get(transfer.assigned_driver_id)
          : null;
        const vehicle = transfer.assigned_vehicle_id
          ? vehicleById.get(transfer.assigned_vehicle_id)
          : null;
        const origin = locationById.get(transfer.origin_location_id);
        const destination = locationById.get(transfer.destination_location_id);
        const haystack = [
          transfer.passenger_reference,
          transfer.status,
          transfer.flight_number,
          transfer.airline,
          driver?.id,
          vehicle?.plate,
          vehicle?.make,
          vehicle?.model,
          origin?.name,
          destination?.name
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();

        return haystack.includes(normalizedQuery);
      })
      .sort((left, right) => {
        if (sortMode === "passenger") {
          return left.passenger_reference.localeCompare(
            right.passenger_reference
          );
        }

        if (sortMode === "eta") {
          return (
            new Date(
              left.estimated_pickup_at ?? left.requested_pickup_at
            ).getTime() -
            new Date(
              right.estimated_pickup_at ?? right.requested_pickup_at
            ).getTime()
          );
        }

        if (sortMode === "driver") {
          const leftDriver = left.assigned_driver_id
            ? (driverById.get(left.assigned_driver_id)?.id ?? "")
            : "";
          const rightDriver = right.assigned_driver_id
            ? (driverById.get(right.assigned_driver_id)?.id ?? "")
            : "";

          return leftDriver.localeCompare(rightDriver);
        }

        return (
          new Date(left.requested_pickup_at).getTime() -
          new Date(right.requested_pickup_at).getTime()
        );
      });
  }, [
    driverById,
    locationById,
    query,
    sortMode,
    statusFilter,
    transfers,
    vehicleById
  ]);

  const filters: { label: string; value: StatusFilter }[] = [
    { label: t("common.active"), value: "active" },
    { label: t("common.pending"), value: "pending" },
    { label: t("common.attention"), value: "attention" }
  ];
  const activeCount = transfers.filter((transfer) =>
    activeStatuses.includes(transfer.status)
  ).length;
  const pendingCount = transfers.filter((transfer) =>
    pendingStatuses.includes(transfer.status)
  ).length;
  const attentionCount = transfers.filter(
    (transfer) =>
      transfer.status === "needs_attention" || transfer.requires_capacity_review
  ).length;
  const delayedCount = transfers.filter(
    (transfer) =>
      activeStatuses.includes(transfer.status) && isDelayed(transfer)
  ).length;
  const availableDrivers = drivers.filter(
    (driver) => driver.status === "available" || driver.status === "standby"
  ).length;
  const metrics: {
    label: string;
    value: number;
    filter?: StatusFilter;
  }[] = [
    {
      label: t("operations.activeTransfers"),
      value: activeCount,
      filter: "active"
    },
    {
      label: t("operations.pendingTransfers"),
      value: pendingCount,
      filter: "pending"
    },
    {
      label: t("operations.attentionRequired"),
      value: attentionCount,
      filter: "attention"
    },
    { label: t("operations.availableDrivers"), value: availableDrivers },
    {
      label: t("operations.delayedTransfers"),
      value: delayedCount,
      filter: "attention"
    }
  ];

  return (
    <section className="grid gap-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {metrics.map((metric) => (
          <button
            className={cn(
              "interactive-lift material-elevated rounded-panel p-4 text-left",
              metric.filter &&
                statusFilter === metric.filter &&
                "ring-2 ring-action/30"
            )}
            disabled={!metric.filter}
            key={metric.label}
            type="button"
            onClick={() => metric.filter && setStatusFilter(metric.filter)}
          >
            <p className="text-sm font-medium text-muted">{metric.label}</p>
            <p className="mt-3 text-3xl font-semibold text-ink">
              {metric.value}
            </p>
          </button>
        ))}
      </div>

      <div className="material-glass-subtle liquid-edge grid gap-3 rounded-panel p-3 lg:grid-cols-[minmax(240px,1fr)_auto_auto] lg:items-end">
        <label className="grid gap-2 text-sm font-medium text-ink">
          <span>{t("operations.searchOperation")}</span>
          <span className="relative">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
            />
            <input
              className="focus-ring h-11 w-full rounded-2xl border border-line/70 bg-panel/86 pl-10 pr-3 text-sm text-ink shadow-soft outline-none backdrop-blur-xl transition-colors placeholder:text-muted focus:border-action"
              placeholder={t("operations.searchPlaceholder")}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </span>
        </label>

        <div
          className="flex flex-wrap gap-2"
          aria-label="Operation status filter"
        >
          {filters.map((filter) => (
            <button
              className={cn(
                "focus-ring rounded-full border px-3 py-2 text-xs font-semibold transition-colors",
                statusFilter === filter.value
                  ? "border-action/40 bg-action/12 text-action"
                  : "border-line/70 bg-panel/62 text-muted hover:text-ink"
              )}
              key={filter.value}
              type="button"
              onClick={() => setStatusFilter(filter.value)}
            >
              {filter.label}
            </button>
          ))}
        </div>

        <label className="grid gap-2 text-sm font-medium text-ink">
          <span>{t("operations.sortBy")}</span>
          <span className="relative">
            <ArrowUpDown
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
            />
            <select
              className="focus-ring h-11 rounded-2xl border border-line/70 bg-panel/86 pl-10 pr-9 text-sm text-ink shadow-soft outline-none backdrop-blur-xl focus:border-action"
              value={sortMode}
              onChange={(event) => setSortMode(event.target.value as SortMode)}
            >
              <option value="pickup">{t("operations.pickupTime")}</option>
              <option value="eta">{t("operations.eta")}</option>
              <option value="driver">{t("operations.driver")}</option>
              <option value="passenger">{t("operations.passenger")}</option>
            </select>
          </span>
        </label>
      </div>

      <div className="table-surface overflow-hidden">
        <div className="flex flex-col gap-2 border-b border-line px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-base font-semibold text-ink">
              {t("operations.boardTitle")}
            </h3>
            <p className="text-sm text-muted">
              {t("operations.boardCount", { count: rows.length })}
            </p>
          </div>
          <Link
            className="focus-ring inline-flex h-10 items-center justify-center gap-2 rounded-2xl border border-line bg-panel px-3 text-sm font-semibold text-ink shadow-soft"
            href="/coordinator/live-map"
          >
            <MapPinned className="h-4 w-4 text-action" aria-hidden="true" />
            {t("operations.openLiveMap")}
          </Link>
        </div>

        <div className="hidden overflow-x-auto xl:block">
          <table className="w-full min-w-[1180px] border-collapse text-left text-sm">
            <thead className="bg-surface text-muted">
              <tr>
                <th className="px-3 py-3 font-medium">
                  {t("operations.driver")}
                </th>
                <th className="px-3 py-3 font-medium">
                  {t("operations.vehicle")}
                </th>
                <th className="px-3 py-3 font-medium">
                  {t("operations.status")}
                </th>
                <th className="px-3 py-3 font-medium">
                  {t("operations.pickupTime")}
                </th>
                <th className="px-3 py-3 font-medium">
                  {t("operations.passenger")}
                </th>
                <th className="px-3 py-3 font-medium">
                  {t("operations.origin")}
                </th>
                <th className="px-3 py-3 font-medium">
                  {t("operations.destination")}
                </th>
                <th className="px-3 py-3 font-medium">
                  {t("operations.passengersShort")}
                </th>
                <th className="px-3 py-3 font-medium">
                  {t("operations.bags")}
                </th>
                <th className="px-3 py-3 font-medium">
                  {t("operations.flight")}
                </th>
                <th className="px-3 py-3 font-medium">{t("operations.eta")}</th>
                <th className="px-3 py-3 font-medium">
                  {t("operations.incident")}
                </th>
                <th className="px-3 py-3 font-medium">
                  {t("operations.actions")}
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr className="border-t border-line">
                  <td className="px-3 py-6 text-muted" colSpan={13}>
                    {t("operations.noMatches")}
                  </td>
                </tr>
              ) : (
                rows.map((transfer) => {
                  const driver = transfer.assigned_driver_id
                    ? driverById.get(transfer.assigned_driver_id)
                    : null;
                  const vehicle = transfer.assigned_vehicle_id
                    ? vehicleById.get(transfer.assigned_vehicle_id)
                    : null;
                  const origin = locationById.get(transfer.origin_location_id);
                  const destination = locationById.get(
                    transfer.destination_location_id
                  );
                  const incident = incidentByTransferId.get(transfer.id);

                  return (
                    <tr
                      className="border-t border-line align-top"
                      key={transfer.id}
                    >
                      <td className="px-3 py-3 font-medium text-ink">
                        {driver ? (
                          <Link
                            className="hover:text-action"
                            href={`/coordinator/drivers/${driver.id}`}
                          >
                            Driver {driver.id.slice(0, 8)}
                          </Link>
                        ) : (
                          t("operations.unassigned")
                        )}
                      </td>
                      <td className="px-3 py-3 text-muted">
                        {vehicle
                          ? `${vehicle.plate} · ${vehicle.make} ${vehicle.model}`
                          : "--"}
                      </td>
                      <td className="px-3 py-3">
                        <StatusPill tone={transferTone(transfer.status)}>
                          {statusLabel(t, transfer.status)}
                        </StatusPill>
                      </td>
                      <td className="px-3 py-3 text-muted">
                        {formatDateTime(transfer.requested_pickup_at, locale)}
                      </td>
                      <td className="px-3 py-3 font-medium text-ink">
                        {transfer.passenger_reference}
                      </td>
                      <td className="px-3 py-3 text-muted">
                        {origin?.name ?? "--"}
                      </td>
                      <td className="px-3 py-3 text-muted">
                        {destination?.name ?? "--"}
                      </td>
                      <td className="px-3 py-3 text-muted">
                        {transfer.passenger_count}
                      </td>
                      <td className="px-3 py-3 text-muted">
                        {transfer.luggage_count}
                      </td>
                      <td className="px-3 py-3 text-muted">
                        {transfer.flight_number ?? "--"}
                      </td>
                      <td className="px-3 py-3 text-muted">
                        {formatTime(transfer.estimated_pickup_at, locale)}
                      </td>
                      <td className="px-3 py-3">
                        {incident ? (
                          <span className="inline-flex items-center gap-1 text-danger">
                            <AlertTriangle
                              className="h-4 w-4"
                              aria-hidden="true"
                            />
                            {statusLabel(t, incident.status)}
                          </span>
                        ) : transfer.requires_capacity_review ? (
                          <span className="text-warning">
                            {t("operations.capacityReview")}
                          </span>
                        ) : (
                          <span className="text-muted">--</span>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex gap-2">
                          <Link
                            className="focus-ring rounded-xl border border-line bg-panel px-2.5 py-1.5 text-xs font-semibold text-ink hover:text-action"
                            href={`/coordinator/transfers/${transfer.id}`}
                          >
                            {t("common.details")}
                          </Link>
                          {driver ? (
                            <Link
                              className="focus-ring rounded-xl border border-line bg-panel px-2.5 py-1.5 text-xs font-semibold text-ink hover:text-action"
                              href={`/coordinator/live-map?driverId=${driver.id}`}
                            >
                              {t("operations.map")}
                            </Link>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="grid gap-3 p-3 xl:hidden">
          {rows.length === 0 ? (
            <p className="rounded-panel border border-line bg-panel p-4 text-sm text-muted">
              {t("operations.noMatches")}
            </p>
          ) : (
            rows.map((transfer) => {
              const driver = transfer.assigned_driver_id
                ? driverById.get(transfer.assigned_driver_id)
                : null;
              const vehicle = transfer.assigned_vehicle_id
                ? vehicleById.get(transfer.assigned_vehicle_id)
                : null;
              const origin = locationById.get(transfer.origin_location_id);
              const destination = locationById.get(
                transfer.destination_location_id
              );
              const incident = incidentByTransferId.get(transfer.id);

              return (
                <article
                  className="rounded-panel border border-line bg-panel p-4 shadow-soft"
                  key={transfer.id}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-ink">
                        {transfer.passenger_reference}
                      </p>
                      <p className="text-sm text-muted">
                        {origin?.name ?? "--"} → {destination?.name ?? "--"}
                      </p>
                    </div>
                    <StatusPill tone={transferTone(transfer.status)}>
                      {statusLabel(t, transfer.status)}
                    </StatusPill>
                  </div>

                  <dl className="mt-4 grid gap-2 text-sm text-muted sm:grid-cols-2">
                    <div>
                      <dt className="text-xs uppercase tracking-normal">
                        {t("operations.pickupTime")}
                      </dt>
                      <dd className="font-medium text-ink">
                        {formatDateTime(transfer.requested_pickup_at, locale)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs uppercase tracking-normal">
                        {t("operations.driver")}
                      </dt>
                      <dd className="font-medium text-ink">
                        {driver
                          ? `Driver ${driver.id.slice(0, 8)}`
                          : t("operations.unassigned")}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs uppercase tracking-normal">
                        {t("operations.vehicle")}
                      </dt>
                      <dd className="font-medium text-ink">
                        {vehicle ? vehicle.plate : "--"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs uppercase tracking-normal">
                        {t("operations.passengersShort")} /{" "}
                        {t("operations.bags")}
                      </dt>
                      <dd className="font-medium text-ink">
                        {transfer.passenger_count} / {transfer.luggage_count}
                      </dd>
                    </div>
                  </dl>

                  {(incident || transfer.requires_capacity_review) && (
                    <div className="mt-4 rounded-2xl border border-warning/40 bg-warning/10 px-3 py-2 text-sm text-warning">
                      {incident
                        ? `${t("operations.incident")}: ${statusLabel(
                            t,
                            incident.status
                          )}`
                        : t("operations.capacityReview")}
                    </div>
                  )}

                  <div className="mt-4 flex flex-wrap gap-2">
                    <Link
                      className="focus-ring rounded-xl border border-line bg-panel px-3 py-2 text-xs font-semibold text-ink"
                      href={`/coordinator/transfers/${transfer.id}`}
                    >
                      {t("common.details")}
                    </Link>
                    {driver ? (
                      <Link
                        className="focus-ring rounded-xl border border-line bg-panel px-3 py-2 text-xs font-semibold text-ink"
                        href={`/coordinator/drivers/${driver.id}`}
                      >
                        {t("operations.driver")}
                      </Link>
                    ) : null}
                  </div>
                </article>
              );
            })
          )}
        </div>
      </div>
    </section>
  );
}
