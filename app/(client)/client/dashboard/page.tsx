import { Clock, History, Plus, Route, Timer } from "lucide-react";
import Link from "next/link";

import { GlassCard } from "@/components/ui/glass-card";
import { MetricCard } from "@/components/ui/metric-card";
import { StatusPill } from "@/components/ui/status-pill";
import { TransferStatusPill } from "@/features/operations/components/transfer-status-pill";
import { ClientTransferLiveStatusCard } from "@/features/operations/components/client-transfer-live-status-card";
import { getClientTransferLiveStatus } from "@/features/operations/client-transfer-live-status-server";
import { getClientTransferContext } from "@/features/operations/queries";
import { getServerDictionary } from "@/i18n/server";
import { translate } from "@/i18n/dictionaries";

function formatDateTime(value: string, locale: string) {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "short",
    timeStyle: "short"
  }).format(new Date(value));
}

export default async function ClientDashboardPage() {
  const { dictionary, locale } = await getServerDictionary();
  const t = (key: string) => translate(dictionary, key);
  const context = await getClientTransferContext();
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
  const liveStatus = currentTransfer
    ? await getClientTransferLiveStatus(currentTransfer.id)
    : null;
  const latestTransfer = context.transfers[0] ?? null;
  const locationById = new Map(
    context.locations.map((location) => [location.id, location])
  );

  return (
    <div className="grid w-full min-w-0 max-w-none gap-5">
      <section className="material-glass-prominent liquid-edge flex flex-col gap-4 rounded-glass p-6 shadow-floating sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="mb-3">
            <StatusPill tone={currentTransfer ? "info" : "neutral"}>
              {currentTransfer
                ? t("client.activeTransfer")
                : t("client.noActiveTransfer")}
            </StatusPill>
          </div>
          <h2 className="text-3xl font-semibold text-ink">
            {t("client.dashboardTitle")}
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
            {t("client.dashboardDescription")}
          </p>
        </div>
        <Link
          className="interactive-lift inline-flex h-12 items-center justify-center gap-2 rounded-2xl border border-action bg-action px-5 text-sm font-semibold text-action-foreground shadow-glow"
          href="/client/transfers/new"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          {t("roles.newTransfer")}
        </Link>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          icon={<Route className="h-4 w-4" aria-hidden="true" />}
          label={t("operations.activeTransfers")}
          tone={activeTransfers.length > 0 ? "info" : "neutral"}
          value={String(activeTransfers.length)}
        />
        <MetricCard
          icon={<History className="h-4 w-4" aria-hidden="true" />}
          label={t("roles.history")}
          value={String(context.transfers.length)}
        />
        <MetricCard
          icon={<Clock className="h-4 w-4" aria-hidden="true" />}
          label={t("common.completed")}
          tone="ok"
          value={String(completedTransfers.length)}
        />
        <MetricCard
          icon={<Timer className="h-4 w-4" aria-hidden="true" />}
          label={t("client.currentEta")}
          tone={currentTransfer?.estimated_pickup_at ? "info" : "neutral"}
          value={
            currentTransfer?.estimated_pickup_at
              ? formatDateTime(currentTransfer.estimated_pickup_at, locale)
              : "--"
          }
        />
      </section>

      {liveStatus ? (
        <ClientTransferLiveStatusCard initialStatus={liveStatus} />
      ) : null}

      <GlassCard material={latestTransfer ? "prominent" : "elevated"}>
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-base font-semibold text-ink">
            {t("client.latestRequest")}
          </h3>
          {latestTransfer ? (
            <TransferStatusPill status={latestTransfer.status} />
          ) : null}
        </div>
        {latestTransfer ? (
          <div className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
            <div>
              <p className="font-medium text-muted">
                {t("operations.passenger")}
              </p>
              <p className="mt-1 text-ink">
                {latestTransfer.passenger_reference}
              </p>
            </div>
            <div>
              <p className="font-medium text-muted">
                {t("operations.pickupTime")}
              </p>
              <p className="mt-1 text-ink">
                {formatDateTime(latestTransfer.requested_pickup_at, locale)}
              </p>
            </div>
            <div>
              <p className="font-medium text-muted">{t("transfer.route")}</p>
              <p className="mt-1 text-ink">
                {locationById.get(latestTransfer.origin_location_id)?.name ??
                  "--"}{" "}
                →{" "}
                {locationById.get(latestTransfer.destination_location_id)
                  ?.name ?? "--"}
              </p>
            </div>
            <div>
              <p className="font-medium text-muted">
                {t("transfer.passengers")} / {t("transfer.luggage")}
              </p>
              <p className="mt-1 text-ink">
                {latestTransfer.passenger_count}{" "}
                {t("operations.passengersShort")} ·{" "}
                {latestTransfer.luggage_count} {t("operations.bags")}
              </p>
            </div>
            {latestTransfer.is_flight_related ? (
              <div>
                <p className="font-medium text-muted">
                  {t("operations.flight")}
                </p>
                <p className="mt-1 text-ink">
                  {latestTransfer.flight_number ?? "--"}
                </p>
              </div>
            ) : null}
            <div>
              <Link
                className="font-medium text-action"
                href={`/client/transfers/${latestTransfer.id}`}
              >
                {t("common.details")}
              </Link>
            </div>
            {latestTransfer.status === "rejected" ? (
              <div className="rounded-panel border border-danger/30 bg-rose-500/10 p-3 sm:col-span-3">
                <p className="font-semibold text-danger">
                  {t("transfer.requestCouldNotBeAccepted")}
                </p>
                <p className="mt-1 text-muted">
                  {t("transfer.contactCoordination")}
                </p>
              </div>
            ) : null}
          </div>
        ) : (
          <p className="mt-3 text-sm text-muted">
            {t("client.noActiveTransfers")}
          </p>
        )}
      </GlassCard>
    </div>
  );
}
