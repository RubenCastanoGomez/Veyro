import { BarChart3, Gauge, Route, Timer } from "lucide-react";

import { StatusPill } from "@/components/ui/status-pill";
import { EventSelector } from "@/features/operations/components/event-selector";
import { getCoordinatorMetricsContext } from "@/features/operations/queries";
import { translate } from "@/i18n/dictionaries";
import { getServerDictionary } from "@/i18n/server";

type CoordinatorMetricsPageProps = {
  searchParams: Promise<{
    eventId?: string;
  }>;
};

function formatPercent(value: number, locale: string) {
  return new Intl.NumberFormat(locale, {
    maximumFractionDigits: 0,
    style: "percent"
  }).format(value);
}

function formatMinutes(value: number | null, locale: string) {
  return value === null
    ? "--"
    : `${new Intl.NumberFormat(locale).format(Math.round(value))} min`;
}

function formatDistance(value: number, locale: string) {
  return `${new Intl.NumberFormat(locale, {
    maximumFractionDigits: 1,
    minimumFractionDigits: 1
  }).format(value)} km`;
}

export default async function CoordinatorMetricsPage({
  searchParams
}: CoordinatorMetricsPageProps) {
  const { eventId } = await searchParams;
  const { dictionary, locale } = await getServerDictionary();
  const t = (key: string) => translate(dictionary, key);
  const context = await getCoordinatorMetricsContext(eventId);
  const { metrics } = context;

  const cards = [
    {
      icon: Gauge,
      label: t("metrics.automationRate"),
      value: formatPercent(metrics.automationRate, locale),
      helper: `${metrics.assignedAutomatically}/${metrics.totalTransfers} ${t("roles.transfers").toLowerCase()}`
    },
    {
      icon: BarChart3,
      label: t("metrics.interventionRate"),
      value: formatPercent(metrics.coordinatorInterventionRate, locale),
      helper: `${metrics.transfersRequiringIntervention} ${t("metrics.requireAttention")}`
    },
    {
      icon: Timer,
      label: t("metrics.averageAssignmentTime"),
      value: formatMinutes(metrics.averageAssignmentMinutes, locale),
      helper: t("metrics.fromCreationToAssignment")
    },
    {
      icon: Route,
      label: t("metrics.emptyKmReduction"),
      value: formatDistance(metrics.emptyMileageReductionKm, locale),
      helper: `${formatDistance(metrics.estimatedActualEmptyKm, locale)} ${t("metrics.currentEstimated")}`
    }
  ];

  return (
    <div className="grid gap-6">
      <section className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="mb-3">
            <StatusPill tone="info">{t("metrics.phase")}</StatusPill>
          </div>
          <h2 className="text-2xl font-semibold text-ink">
            {t("metrics.title")}
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
            {t("metrics.description")}
          </p>
        </div>
      </section>

      <EventSelector
        basePath="/coordinator/metrics"
        events={context.events}
        selectedEventId={context.selectedEvent?.id ?? null}
      />

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon;

          return (
            <article
              className="material-elevated rounded-panel p-4"
              key={card.label}
            >
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-medium text-muted">{card.label}</p>
                <Icon className="h-4 w-4 text-action" aria-hidden="true" />
              </div>
              <p className="mt-3 text-2xl font-semibold text-ink">
                {card.value}
              </p>
              <p className="mt-1 text-xs text-muted">{card.helper}</p>
            </article>
          );
        })}
      </section>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            label: t("metrics.totalTransfers"),
            value: String(metrics.totalTransfers)
          },
          {
            label: t("metrics.completed"),
            value: String(metrics.completedTransfers)
          },
          {
            label: t("metrics.cancelled"),
            value: String(metrics.cancelledTransfers)
          },
          {
            label: t("metrics.chained"),
            value: String(metrics.chainedTransfers)
          },
          {
            label: t("metrics.delays"),
            value: String(metrics.delayedTransfers)
          },
          {
            label: t("metrics.baselineEmptyKm"),
            value: formatDistance(metrics.estimatedBaselineEmptyKm, locale)
          },
          {
            label: t("metrics.actualEmptyKm"),
            value: formatDistance(metrics.estimatedActualEmptyKm, locale)
          },
          {
            label: t("metrics.manualFailure"),
            value: String(metrics.transfersRequiringIntervention)
          }
        ].map((metric) => (
          <div
            className="material-elevated rounded-panel p-4"
            key={metric.label}
          >
            <p className="text-sm font-medium text-muted">{metric.label}</p>
            <p className="mt-3 text-xl font-semibold text-ink">
              {metric.value}
            </p>
          </div>
        ))}
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="table-surface">
          <div className="border-b border-line px-4 py-3">
            <h3 className="text-base font-semibold text-ink">
              {t("metrics.servicesByDriver")}
            </h3>
          </div>
          <table className="w-full border-collapse text-left text-sm">
            <thead className="bg-surface text-muted">
              <tr>
                <th className="px-3 py-2 font-medium">{t("roles.driver")}</th>
                <th className="px-3 py-2 font-medium">{t("metrics.total")}</th>
                <th className="px-3 py-2 font-medium">{t("metrics.active")}</th>
                <th className="px-3 py-2 font-medium">
                  {t("metrics.completed")}
                </th>
              </tr>
            </thead>
            <tbody>
              {metrics.servicesByDriver.length === 0 ? (
                <tr className="border-t border-line">
                  <td className="px-3 py-3 text-muted" colSpan={4}>
                    {t("metrics.noDriverServices")}
                  </td>
                </tr>
              ) : (
                metrics.servicesByDriver.slice(0, 8).map((driver) => (
                  <tr className="border-t border-line" key={driver.id}>
                    <td className="px-3 py-3 font-medium text-ink">
                      {driver.label}
                    </td>
                    <td className="px-3 py-3 text-muted">{driver.total}</td>
                    <td className="px-3 py-3 text-muted">{driver.active}</td>
                    <td className="px-3 py-3 text-muted">{driver.completed}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="table-surface">
          <div className="border-b border-line px-4 py-3">
            <h3 className="text-base font-semibold text-ink">
              {t("metrics.vehicleUtilization")}
            </h3>
          </div>
          <table className="w-full border-collapse text-left text-sm">
            <thead className="bg-surface text-muted">
              <tr>
                <th className="px-3 py-2 font-medium">
                  {t("operations.vehicle")}
                </th>
                <th className="px-3 py-2 font-medium">
                  {t("metrics.services")}
                </th>
                <th className="px-3 py-2 font-medium">
                  {t("metrics.utilization")}
                </th>
                <th className="px-3 py-2 font-medium">{t("metrics.active")}</th>
              </tr>
            </thead>
            <tbody>
              {metrics.vehicleUtilization.length === 0 ? (
                <tr className="border-t border-line">
                  <td className="px-3 py-3 text-muted" colSpan={4}>
                    {t("metrics.noVehicleServices")}
                  </td>
                </tr>
              ) : (
                metrics.vehicleUtilization.slice(0, 8).map((vehicle) => (
                  <tr className="border-t border-line" key={vehicle.id}>
                    <td className="px-3 py-3 font-medium text-ink">
                      {vehicle.label}
                    </td>
                    <td className="px-3 py-3 text-muted">{vehicle.total}</td>
                    <td className="px-3 py-3 text-muted">
                      {formatPercent(vehicle.utilizationRate, locale)}
                    </td>
                    <td className="px-3 py-3 text-muted">{vehicle.active}</td>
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
