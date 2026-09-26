import {
  AlertTriangle,
  CarFront,
  Clock,
  Map as MapIcon,
  Radio,
  Route,
  Siren,
  Users
} from "lucide-react";
import Link from "next/link";

import { GlassCard } from "@/components/ui/glass-card";
import { MetricCard } from "@/components/ui/metric-card";
import { PageHeader, SectionHeader } from "@/components/ui/page-header";
import { StatusPill } from "@/components/ui/status-pill";
import { TransferStatusPill } from "@/features/operations/components/transfer-status-pill";
import { ClientAccessLinkCard } from "@/features/invitations/components/client-access-link-card";
import { getServerEnv } from "@/config/env";
import { getCoordinatorAlertsContext } from "@/features/operations/queries";
import { statusLabel } from "@/i18n/labels";
import { getServerDictionary } from "@/i18n/server";
import { translate } from "@/i18n/dictionaries";

function formatDateTime(value: string, locale: string) {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "short",
    timeStyle: "short"
  }).format(new Date(value));
}

export default async function CoordinatorDashboardPage() {
  const accessLinkConfig = getServerEnv();
  const { dictionary, locale } = await getServerDictionary();
  const t = (key: string, params?: Record<string, string | number>) =>
    translate(dictionary, key, params);
  const context = await getCoordinatorAlertsContext();
  const activeEvent = context.selectedEvent;
  const pendingTransfers = context.transfers.filter((transfer) =>
    ["requested", "assigning", "needs_attention"].includes(transfer.status)
  );
  const activeTransfers = context.transfers.filter((transfer) =>
    [
      "assigned",
      "confirmed",
      "driver_en_route",
      "driver_arrived",
      "passenger_on_board",
      "in_progress"
    ].includes(transfer.status)
  );
  const availableDrivers = context.drivers.filter((driver) =>
    ["available", "standby"].includes(driver.status)
  ).length;
  const busyDrivers = context.drivers.filter((driver) =>
    [
      "reserved",
      "en_route_to_pickup",
      "waiting",
      "transporting",
      "incident"
    ].includes(driver.status)
  ).length;
  const openIncidents = context.incidents.filter((incident) =>
    ["open", "under_review"].includes(incident.status)
  ).length;
  const availableVehicles = context.vehicles.filter(
    (vehicle) => vehicle.status === "available"
  ).length;
  const upcomingTransfers = context.transfers
    .filter((transfer) =>
      [
        "requested",
        "assigning",
        "assigned",
        "confirmed",
        "driver_en_route"
      ].includes(transfer.status)
    )
    .slice(0, 5);
  const topAlerts = context.alerts.slice(0, 4);
  const locationById = new globalThis.Map(
    context.locations.map((location) => [location.id, location])
  );
  const criticalAlerts = context.alerts.filter(
    (alert) => alert.severity === "critical"
  ).length;
  const warningAlerts = context.alerts.filter(
    (alert) => alert.severity === "warning"
  ).length;

  return (
    <div className="grid gap-6">
      <PageHeader
        actions={
          <>
            <Link
              className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl border border-action/80 bg-action px-4 text-sm font-medium text-action-foreground shadow-glow"
              href="/coordinator/live-map"
            >
              <MapIcon className="h-4 w-4" aria-hidden="true" />
              {t("roles.liveMap")}
            </Link>
            <Link
              className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl border border-line/70 bg-panel/72 px-4 text-sm font-medium text-ink shadow-soft backdrop-blur-xl"
              href="/coordinator/alerts"
            >
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              {t("roles.alerts")}
            </Link>
          </>
        }
        eyebrow={
          <StatusPill
            tone={
              criticalAlerts > 0
                ? "danger"
                : warningAlerts > 0
                  ? "warning"
                  : "ok"
            }
          >
            {criticalAlerts > 0
              ? t("coordinator.interventionRequired")
              : warningAlerts > 0
                ? t("coordinator.operationWithWarnings")
                : t("coordinator.operationStable")}
          </StatusPill>
        }
        subtitle={t("coordinator.dashboardSubtitle")}
        title={t("roles.coordinatorTitle")}
      />

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          href="/coordinator/transfers?status=active"
          icon={<Route className="h-4 w-4" aria-hidden="true" />}
          label={t("operations.activeTransfers")}
          tone="info"
          value={String(activeTransfers.length)}
        />
        <MetricCard
          href="/coordinator/transfers?status=pending"
          icon={<Clock className="h-4 w-4" aria-hidden="true" />}
          label={t("operations.pendingTransfers")}
          tone={pendingTransfers.length > 0 ? "warning" : "ok"}
          value={String(pendingTransfers.length)}
        />
        <MetricCard
          href="/coordinator/drivers?status=available"
          icon={<Users className="h-4 w-4" aria-hidden="true" />}
          label={t("operations.availableDrivers")}
          tone="ok"
          value={String(availableDrivers)}
        />
        <MetricCard
          href="/coordinator/incidents?status=open"
          icon={<Siren className="h-4 w-4" aria-hidden="true" />}
          label={t("coordinator.openIncidents")}
          tone={openIncidents > 0 ? "danger" : "ok"}
          value={String(openIncidents)}
        />
        <MetricCard
          href="/coordinator/vehicles?status=available"
          icon={<CarFront className="h-4 w-4" aria-hidden="true" />}
          label={t("coordinator.availableVehicles")}
          value={String(availableVehicles)}
        />
        <MetricCard
          href="/coordinator/drivers?status=busy"
          icon={<Radio className="h-4 w-4" aria-hidden="true" />}
          label={t("coordinator.busyDrivers")}
          tone={busyDrivers > 0 ? "warning" : "neutral"}
          value={String(busyDrivers)}
        />
        <MetricCard
          href="/coordinator/alerts?severity=critical"
          icon={<AlertTriangle className="h-4 w-4" aria-hidden="true" />}
          label={t("coordinator.criticalAlerts")}
          tone={criticalAlerts > 0 ? "danger" : "ok"}
          value={String(criticalAlerts)}
        />
        <MetricCard
          href="/coordinator/locations"
          icon={<MapIcon className="h-4 w-4" aria-hidden="true" />}
          label={t("roles.locations")}
          value={String(context.locations.length)}
        />
      </section>

      <section className="grid gap-4 lg:grid-cols-[1.15fr_0.85fr]">
        <GlassCard intensity="strong">
          <SectionHeader
            actions={
              <StatusPill tone={activeEvent ? "info" : "warning"}>
                {activeEvent?.status
                  ? statusLabel(t, activeEvent.status)
                  : t("coordinator.noEvent")}
              </StatusPill>
            }
            subtitle={
              activeEvent
                ? t("coordinator.quickAccessSubtitle")
                : t("coordinator.createEventHint")
            }
            title={activeEvent?.name ?? t("coordinator.activeEvent")}
          />

          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {activeEvent
              ? [
                  [
                    t("roles.alerts"),
                    `/coordinator/alerts?eventId=${activeEvent.id}`
                  ],
                  [
                    t("roles.liveMap"),
                    `/coordinator/live-map?eventId=${activeEvent.id}`
                  ],
                  [
                    t("roles.transfers"),
                    `/coordinator/transfers?eventId=${activeEvent.id}`
                  ],
                  [
                    t("roles.drivers"),
                    `/coordinator/drivers?eventId=${activeEvent.id}`
                  ],
                  [
                    t("roles.vehicles"),
                    `/coordinator/vehicles?eventId=${activeEvent.id}`
                  ],
                  [
                    t("roles.metrics"),
                    `/coordinator/metrics?eventId=${activeEvent.id}`
                  ]
                ].map(([label, href]) => (
                  <Link
                    className="interactive-lift rounded-2xl border border-line/70 bg-panel/70 p-3 text-sm font-medium text-ink shadow-soft backdrop-blur-xl"
                    href={href}
                    key={href}
                  >
                    {label}
                  </Link>
                ))
              : null}
          </div>

          {activeEvent ? (
            <div className="mt-5">
              <ClientAccessLinkCard
                eventId={activeEvent.id}
                maxUses={accessLinkConfig.CLIENT_ACCESS_LINK_MAX_USES}
                ttlDays={accessLinkConfig.CLIENT_ACCESS_LINK_TTL_DAYS}
              />
            </div>
          ) : null}

          {topAlerts.length > 0 ? (
            <div className="mt-5 grid gap-3">
              <SectionHeader title={t("coordinator.operationalAlerts")} />
              {topAlerts.map((alert) => (
                <Link
                  className="rounded-2xl border border-line/70 bg-surface/70 p-3 text-sm shadow-soft"
                  href={alert.href ?? "/coordinator/alerts"}
                  key={alert.id}
                >
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-semibold text-ink">
                      {alert.titleKey
                        ? t(alert.titleKey, alert.titleValues)
                        : alert.title}
                    </p>
                    <StatusPill
                      tone={
                        alert.severity === "critical"
                          ? "danger"
                          : alert.severity === "warning"
                            ? "warning"
                            : "info"
                      }
                    >
                      {t(`severity.${alert.severity}`)}
                    </StatusPill>
                  </div>
                  <p className="mt-1 line-clamp-2 text-muted">
                    {alert.descriptionKey
                      ? t(alert.descriptionKey, alert.descriptionValues)
                      : alert.description}
                  </p>
                </Link>
              ))}
            </div>
          ) : null}
        </GlassCard>

        <GlassCard>
          <SectionHeader
            actions={
              <StatusPill tone="info">{upcomingTransfers.length}</StatusPill>
            }
            subtitle={t("coordinator.upcomingSubtitle")}
            title={t("coordinator.upcomingServices")}
          />
          <div className="mt-4 grid gap-3">
            {upcomingTransfers.length === 0 ? (
              <p className="rounded-2xl border border-line/70 bg-surface/70 p-4 text-sm text-muted">
                {t("coordinator.noUpcomingServices")}
              </p>
            ) : (
              upcomingTransfers.map((transfer) => {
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
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-ink">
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
                  </Link>
                );
              })
            )}
          </div>
        </GlassCard>
      </section>
    </div>
  );
}
