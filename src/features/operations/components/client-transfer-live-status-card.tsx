"use client";

import { Clock3, Navigation, Users } from "lucide-react";
import { useEffect, useState } from "react";

import { GlassCard } from "@/components/ui/glass-card";
import type { ClientTransferLiveStatus } from "@/features/operations/client-transfer-live-status-server";
import { useI18n } from "@/i18n/client";

type ClientTransferLiveStatusCardProps = {
  initialStatus: ClientTransferLiveStatus;
};

const refreshIntervalMs = 30_000;

function formatTime(value: string, locale: string) {
  return new Intl.DateTimeFormat(locale, {
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(value));
}

export function ClientTransferLiveStatusCard({
  initialStatus
}: ClientTransferLiveStatusCardProps) {
  const { locale, t } = useI18n();
  const [polledStatus, setPolledStatus] =
    useState<ClientTransferLiveStatus | null>(null);
  const status =
    polledStatus &&
    polledStatus.transferId === initialStatus.transferId &&
    new Date(polledStatus.observedAt).getTime() >
      new Date(initialStatus.observedAt).getTime()
      ? polledStatus
      : initialStatus;

  useEffect(() => {
    let cancelled = false;

    async function refreshStatus() {
      if (document.visibilityState === "hidden") {
        return;
      }

      try {
        const response = await fetch(
          `/api/client/transfers/${encodeURIComponent(initialStatus.transferId)}/live-status`,
          { cache: "no-store" }
        );

        if (response.ok && !cancelled) {
          setPolledStatus((await response.json()) as ClientTransferLiveStatus);
        }
      } catch {
        // Keep the latest valid status when a refresh is temporarily unavailable.
      }
    }

    const interval = window.setInterval(refreshStatus, refreshIntervalMs);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [initialStatus.transferId]);

  const nearbyLabel =
    status.nearbyAvailableDriversCount === null
      ? t("client.nearbyDriversUnavailable")
      : status.nearbyAvailableDriversCount === 0
        ? t("client.noNearbyDriversAvailable")
        : t("client.availableDriversNearby", {
            count: status.nearbyAvailableDriversCount
          });
  const transferStateLabel = t(`client.${status.transferState}`);
  const displayedArrivalAt = status.driverReady
    ? status.driverArrivedAt
    : status.estimatedDriverArrivalAt;

  let etaLabel = t("client.etaUnavailable");

  if (status.driverEtaState === "driver_ready") {
    etaLabel = t("client.driverReadyForPickup");
  } else if (
    status.driverEtaState === "available" &&
    status.driverEtaMinutes !== null
  ) {
    etaLabel = t("client.yourDriverArrivesIn", {
      minutes: status.driverEtaMinutes
    });
  } else if (status.driverEtaState === "driver_not_assigned") {
    etaLabel = t("client.driverNotAssignedYet");
  } else if (status.driverEtaState === "driver_location_unavailable") {
    etaLabel = t("client.driverLocationUnavailable");
  } else if (status.driverEtaState === "pickup_location_unavailable") {
    etaLabel = t("client.pickupLocationUnavailable");
  } else if (status.driverEtaState === "not_applicable") {
    etaLabel = transferStateLabel;
  }

  return (
    <GlassCard material="prominent">
      <div aria-live="polite" className="grid gap-4">
        <div>
          <p className="text-xs font-semibold uppercase text-muted">
            {t("client.transferLiveStatus")}
          </p>
          <p className="mt-1 text-lg font-semibold text-ink">
            {transferStateLabel}
          </p>
        </div>
        <div className="grid divide-y divide-line border-y border-line sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <div className="flex min-w-0 items-start gap-3 py-3 sm:pr-3">
            <Users
              className="mt-0.5 h-4 w-4 shrink-0 text-action"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className="text-xs font-medium text-muted">
                {t("client.driversNearby")}
              </p>
              <p className="mt-1 text-sm font-semibold text-ink">
                {nearbyLabel}
              </p>
            </div>
          </div>
          <div className="flex min-w-0 items-start gap-3 py-3 sm:px-3">
            <Navigation
              className="mt-0.5 h-4 w-4 shrink-0 text-action"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className="text-xs font-medium text-muted">
                {t("client.driverEta")}
              </p>
              <p className="mt-1 text-sm font-semibold text-ink">{etaLabel}</p>
            </div>
          </div>
          <div className="flex min-w-0 items-start gap-3 py-3 sm:pl-3">
            <Clock3
              className="mt-0.5 h-4 w-4 shrink-0 text-action"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className="text-xs font-medium text-muted">
                {status.driverReady
                  ? t("client.arrivedAt")
                  : t("client.estimatedArrival")}
              </p>
              <p className="mt-1 text-sm font-semibold text-ink">
                {displayedArrivalAt
                  ? formatTime(displayedArrivalAt, locale)
                  : "--"}
              </p>
            </div>
          </div>
        </div>
      </div>
    </GlassCard>
  );
}
