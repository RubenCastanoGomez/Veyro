import { ExternalLink, Siren } from "lucide-react";
import Link from "next/link";

import { StatusPill } from "@/components/ui/status-pill";
import { EventSelector } from "@/features/operations/components/event-selector";
import { IncidentStatusActions } from "@/features/operations/components/incident-status-actions";
import { getCoordinatorIncidentsContext } from "@/features/operations/queries";
import { translate } from "@/i18n/dictionaries";
import { statusLabel } from "@/i18n/labels";
import { getServerDictionary } from "@/i18n/server";
import type { IncidentStatus } from "@/types/domain";

type CoordinatorIncidentsPageProps = {
  searchParams: Promise<{
    eventId?: string;
    status?: string;
  }>;
};

function formatDateTime(value: string, locale: string) {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "short",
    timeStyle: "short"
  }).format(new Date(value));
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

export default async function CoordinatorIncidentsPage({
  searchParams
}: CoordinatorIncidentsPageProps) {
  const { eventId, status } = await searchParams;
  const { dictionary, locale } = await getServerDictionary();
  const t = (key: string) => translate(dictionary, key);
  const context = await getCoordinatorIncidentsContext(eventId);
  const driverById = new Map(
    context.drivers.map((driver) => [driver.id, driver])
  );
  const transferById = new Map(
    context.transfers.map((transfer) => [transfer.id, transfer])
  );
  const openCount = context.incidents.filter(
    (incident) => incident.status === "open"
  ).length;
  const reviewCount = context.incidents.filter(
    (incident) => incident.status === "under_review"
  ).length;
  const closedCount = context.incidents.filter((incident) =>
    ["resolved", "dismissed"].includes(incident.status)
  ).length;
  const filteredIncidents = context.incidents.filter((incident) => {
    if (status === "open") {
      return ["open", "under_review"].includes(incident.status);
    }

    if (status) {
      return incident.status === status;
    }

    return true;
  });

  return (
    <div className="grid gap-6">
      <section className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="mb-3">
            <StatusPill tone={openCount > 0 ? "danger" : "ok"}>
              {openCount > 0
                ? t("incident.openBadge")
                : t("incident.noBlocking")}
            </StatusPill>
          </div>
          <h2 className="text-2xl font-semibold text-ink">
            {t("incident.title")}
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
            {t("incident.pageDescription")}
          </p>
        </div>
        <Link
          className="inline-flex h-11 items-center justify-center gap-2 rounded-panel border border-action bg-action px-4 text-sm font-medium text-action-foreground shadow-soft"
          href="/coordinator/alerts"
        >
          {t("roles.alerts")}
          <ExternalLink className="h-4 w-4" aria-hidden="true" />
        </Link>
      </section>

      <EventSelector
        basePath="/coordinator/incidents"
        events={context.events}
        selectedEventId={context.selectedEvent?.id ?? null}
      />

      <section className="grid gap-3 sm:grid-cols-3">
        {[
          { label: t("incident.openMetric"), value: String(openCount) },
          { label: t("incident.reviewMetric"), value: String(reviewCount) },
          { label: t("incident.closedMetric"), value: String(closedCount) }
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
        {filteredIncidents.length === 0 ? (
          <div className="rounded-panel border border-line bg-panel/86 p-5 shadow-soft">
            <StatusPill tone="ok">{t("incident.none")}</StatusPill>
            <h3 className="mt-3 text-base font-semibold text-ink">
              {t("incident.noneTitle")}
            </h3>
            <p className="mt-1 text-sm leading-6 text-muted">
              {t("incident.noneBody")}
            </p>
          </div>
        ) : (
          filteredIncidents.map((incident) => {
            const driver = incident.driver_id
              ? driverById.get(incident.driver_id)
              : null;
            const transfer = incident.transfer_id
              ? transferById.get(incident.transfer_id)
              : null;

            return (
              <article
                className="grid gap-4 material-elevated rounded-panel p-4 lg:grid-cols-[1fr_320px]"
                key={incident.id}
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusPill tone={getIncidentTone(incident.status)}>
                      <Siren className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                      {statusLabel(t, incident.status)}
                    </StatusPill>
                    <StatusPill tone="neutral">
                      {t(`incidentTypes.${incident.type}`)}
                    </StatusPill>
                  </div>

                  <h3 className="mt-3 text-base font-semibold text-ink">
                    {transfer?.passenger_reference ??
                      t("incident.operationalIncident")}
                  </h3>
                  <p className="mt-1 max-w-3xl text-sm leading-6 text-muted">
                    {incident.description}
                  </p>

                  <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
                    <div>
                      <dt className="font-medium text-muted">
                        {t("roles.driver")}
                      </dt>
                      <dd className="mt-1 text-ink">
                        {driver ? driver.user_id.slice(0, 8) : "--"}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-medium text-muted">
                        {t("incident.created")}
                      </dt>
                      <dd className="mt-1 text-ink">
                        {formatDateTime(incident.created_at, locale)}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-medium text-muted">
                        {t("roles.transfers")}
                      </dt>
                      <dd className="mt-1 text-ink">
                        {transfer ? (
                          <Link
                            className="font-medium text-action"
                            href={`/coordinator/transfers/${transfer.id}`}
                          >
                            {t("incident.openTransfer")}
                          </Link>
                        ) : (
                          "--"
                        )}
                      </dd>
                    </div>
                  </dl>
                </div>

                <IncidentStatusActions
                  currentStatus={incident.status}
                  eventId={incident.event_id}
                  incidentId={incident.id}
                />
              </article>
            );
          })
        )}
      </section>
    </div>
  );
}
