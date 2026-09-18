import { AlertTriangle, CircleAlert, ExternalLink, Info } from "lucide-react";
import Link from "next/link";

import { StatusPill } from "@/components/ui/status-pill";
import { EventSelector } from "@/features/operations/components/event-selector";
import { getCoordinatorAlertsContext } from "@/features/operations/queries";
import { translate } from "@/i18n/dictionaries";
import { getServerDictionary } from "@/i18n/server";

import type { AlertSeverity } from "@/features/operations/alerts";

type CoordinatorAlertsPageProps = {
  searchParams: Promise<{
    eventId?: string;
    severity?: AlertSeverity;
  }>;
};

const severityContent: Record<
  AlertSeverity,
  {
    labelKey: string;
    tone: "danger" | "info" | "warning";
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  critical: {
    icon: CircleAlert,
    labelKey: "severity.critical",
    tone: "danger"
  },
  info: {
    icon: Info,
    labelKey: "severity.info",
    tone: "info"
  },
  warning: {
    icon: AlertTriangle,
    labelKey: "severity.warning",
    tone: "warning"
  }
};

export default async function CoordinatorAlertsPage({
  searchParams
}: CoordinatorAlertsPageProps) {
  const { eventId, severity } = await searchParams;
  const { dictionary } = await getServerDictionary();
  const t = (key: string, params?: Record<string, number | string>) =>
    translate(dictionary, key, params);
  const context = await getCoordinatorAlertsContext(eventId);
  const criticalCount = context.alerts.filter(
    (alert) => alert.severity === "critical"
  ).length;
  const warningCount = context.alerts.filter(
    (alert) => alert.severity === "warning"
  ).length;
  const needsAttentionCount = context.transfers.filter(
    (transfer) => transfer.status === "needs_attention"
  ).length;
  const filteredAlerts = severity
    ? context.alerts.filter((alert) => alert.severity === severity)
    : context.alerts;

  return (
    <div className="grid gap-6">
      <section className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="mb-3">
            <StatusPill tone={criticalCount > 0 ? "danger" : "ok"}>
              {criticalCount > 0
                ? t("alerts.interventionRequired")
                : t("alerts.operationStable")}
            </StatusPill>
          </div>
          <h2 className="text-2xl font-semibold text-ink">
            {t("alerts.title")}
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
            {t("alerts.description")}
          </p>
        </div>
        <Link
          className="inline-flex h-11 items-center justify-center gap-2 rounded-panel border border-action bg-action px-4 text-sm font-medium text-action-foreground shadow-soft"
          href="/coordinator/transfers"
        >
          {t("roles.transfers")}
          <ExternalLink className="h-4 w-4" aria-hidden="true" />
        </Link>
      </section>

      <EventSelector
        basePath="/coordinator/alerts"
        events={context.events}
        selectedEventId={context.selectedEvent?.id ?? null}
      />

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: t("alerts.criticalAlerts"), value: String(criticalCount) },
          { label: t("alerts.warnings"), value: String(warningCount) },
          {
            label: t("alerts.needsAttention"),
            value: String(needsAttentionCount)
          },
          {
            label: t("alerts.openIncidents"),
            value: String(context.incidents.length)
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

      <section className="grid gap-3">
        {filteredAlerts.length === 0 ? (
          <div className="rounded-panel border border-line bg-panel/86 p-5 shadow-soft">
            <StatusPill tone="ok">{t("alerts.none")}</StatusPill>
            <h3 className="mt-3 text-base font-semibold text-ink">
              {t("alerts.noneTitle")}
            </h3>
            <p className="mt-1 text-sm leading-6 text-muted">
              {t("alerts.noneBody")}
            </p>
          </div>
        ) : (
          filteredAlerts.map((alert) => {
            const content = severityContent[alert.severity];
            const Icon = content.icon;

            return (
              <article
                className="grid gap-4 material-elevated rounded-panel p-4 sm:grid-cols-[1fr_auto]"
                key={alert.id}
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusPill tone={content.tone}>
                      <Icon className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                      {t(content.labelKey)}
                    </StatusPill>
                    <StatusPill tone="neutral">
                      {t(`alerts.category.${alert.category}`)}
                    </StatusPill>
                  </div>
                  <h3 className="mt-3 text-base font-semibold text-ink">
                    {alert.titleKey
                      ? t(alert.titleKey, alert.titleValues)
                      : alert.title}
                  </h3>
                  <p className="mt-1 max-w-3xl text-sm leading-6 text-muted">
                    {alert.descriptionKey
                      ? t(alert.descriptionKey, alert.descriptionValues)
                      : alert.description}
                  </p>
                </div>

                {alert.href ? (
                  <Link
                    className="inline-flex h-10 items-center justify-center gap-2 rounded-panel border border-line bg-surface px-3 text-sm font-medium text-ink"
                    href={alert.href}
                  >
                    {t("alerts.open")}
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  </Link>
                ) : null}
              </article>
            );
          })
        )}
      </section>
    </div>
  );
}
