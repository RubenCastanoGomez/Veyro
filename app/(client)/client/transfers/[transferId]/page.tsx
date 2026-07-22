import Link from "next/link";
import { notFound } from "next/navigation";

import { CancelTransferButton } from "@/features/operations/components/cancel-transfer-button";
import { TransferStatusPill } from "@/features/operations/components/transfer-status-pill";
import { TransferNotesPanel } from "@/features/operations/components/transfer-notes-panel";
import { ClientTransferLiveStatusCard } from "@/features/operations/components/client-transfer-live-status-card";
import { getClientTransferLiveStatus } from "@/features/operations/client-transfer-live-status-server";
import { getTransferDetailsContext } from "@/features/operations/queries";
import { canClientEditTransferNotes } from "@/features/operations/transfer-notes";
import { translate } from "@/i18n/dictionaries";
import { priorityLabel, transferEventLabel } from "@/i18n/labels";
import { getServerDictionary } from "@/i18n/server";

type TransferDetailPageProps = {
  params: Promise<{
    transferId: string;
  }>;
};

function formatDateTime(value: string | null, locale: string) {
  return value
    ? new Intl.DateTimeFormat(locale, {
        dateStyle: "short",
        timeStyle: "short"
      }).format(new Date(value))
    : "--";
}

export default async function TransferDetailPage({
  params
}: TransferDetailPageProps) {
  const { transferId } = await params;
  const { dictionary, locale } = await getServerDictionary();
  const t = (key: string) => translate(dictionary, key);
  const context = await getTransferDetailsContext(transferId);

  if (!context.transfer) {
    notFound();
  }

  const transfer = context.transfer;
  const liveStatus = await getClientTransferLiveStatus(transfer.id);
  const locationById = new Map(
    context.locations.map((location) => [location.id, location])
  );
  const driver = transfer.assigned_driver_id
    ? context.drivers.find((item) => item.id === transfer.assigned_driver_id)
    : null;
  const vehicle = transfer.assigned_vehicle_id
    ? context.vehicles.find((item) => item.id === transfer.assigned_vehicle_id)
    : null;
  const canCancel = [
    "requested",
    "assigning",
    "assigned",
    "confirmed"
  ].includes(transfer.status);

  return (
    <div className="grid gap-6">
      <section className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <TransferStatusPill status={transfer.status} />
          <h2 className="mt-3 text-2xl font-semibold text-ink">
            Transfer {transfer.passenger_reference}
          </h2>
          <p className="mt-2 text-sm leading-6 text-muted">
            {t("transfer.requestedPickup")}:{" "}
            {formatDateTime(transfer.requested_pickup_at, locale)}
          </p>
        </div>
        <Link
          className="inline-flex h-11 items-center justify-center rounded-panel border border-line bg-panel/86 px-4 text-sm font-medium text-ink shadow-soft"
          href="/client/history"
        >
          {t("roles.history")}
        </Link>
      </section>

      {transfer.status === "rejected" ? (
        <section className="grid gap-3 rounded-panel border border-danger/30 bg-rose-500/10 p-4">
          <h3 className="text-base font-semibold text-danger">
            {t("transfer.requestCouldNotBeAccepted")}
          </h3>
          <p className="text-sm leading-6 text-ink">
            <span className="font-semibold">
              {t("transfer.rejectionReason")}:
            </span>{" "}
            {transfer.rejection_reason
              ? t(`transfer.rejectionReasons.${transfer.rejection_reason}`)
              : "--"}
          </p>
          {transfer.rejection_note ? (
            <p className="whitespace-pre-wrap text-sm leading-6 text-ink">
              {transfer.rejection_note}
            </p>
          ) : null}
          <p className="text-sm text-muted">
            {t("transfer.contactCoordination")}
          </p>
          {transfer.rejected_at ? (
            <p className="text-xs text-muted">
              {t("transfer.rejectedAt")}:{" "}
              {formatDateTime(transfer.rejected_at, locale)}
            </p>
          ) : null}
        </section>
      ) : null}

      <ClientTransferLiveStatusCard initialStatus={liveStatus} />

      <section className="grid gap-4 material-elevated rounded-panel p-4">
        <h3 className="text-base font-semibold text-ink">
          {t("transfer.route")}
        </h3>
        <dl className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className="font-medium text-muted">{t("operations.origin")}</dt>
            <dd className="mt-1 text-ink">
              {locationById.get(transfer.origin_location_id)?.name ?? "--"}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-muted">
              {t("operations.destination")}
            </dt>
            <dd className="mt-1 text-ink">
              {locationById.get(transfer.destination_location_id)?.name ?? "--"}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-muted">
              {t("transfer.passengers")}
            </dt>
            <dd className="mt-1 text-ink">{transfer.passenger_count}</dd>
          </div>
          <div>
            <dt className="font-medium text-muted">{t("transfer.luggage")}</dt>
            <dd className="mt-1 text-ink">{transfer.luggage_count}</dd>
          </div>
          <div>
            <dt className="font-medium text-muted">
              {t("transfer.standardCapacity")}
            </dt>
            <dd className="mt-1 text-ink">{transfer.fits_standard_vehicle}</dd>
          </div>
          <div>
            <dt className="font-medium text-muted">{t("transfer.priority")}</dt>
            <dd className="mt-1 text-ink">
              {priorityLabel(t, transfer.priority)}
            </dd>
          </div>
          {transfer.requires_capacity_review ? (
            <div>
              <dt className="font-medium text-muted">{t("transfer.review")}</dt>
              <dd className="mt-1 font-semibold text-warning">
                {t("transfer.capacityReviewRequired")}
              </dd>
            </div>
          ) : null}
        </dl>
      </section>

      <TransferNotesPanel
        canEdit={canClientEditTransferNotes(transfer.status)}
        initialNotes={transfer.notes}
        key={`${transfer.id}:${transfer.notes ?? ""}`}
        transferId={transfer.id}
      />

      {transfer.is_flight_related ? (
        <section className="grid gap-4 material-elevated rounded-panel p-4">
          <h3 className="text-base font-semibold text-ink">
            {t("transfer.flightInfo")}
          </h3>
          <dl className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <dt className="font-medium text-muted">
                {t("transfer.flightNumber")}
              </dt>
              <dd className="mt-1 text-ink">
                {transfer.flight_number ?? "--"}
              </dd>
            </div>
            <div>
              <dt className="font-medium text-muted">
                {t("transfer.airline")}
              </dt>
              <dd className="mt-1 text-ink">{transfer.airline ?? "--"}</dd>
            </div>
            <div>
              <dt className="font-medium text-muted">
                {t("transfer.flightScheduledArrival")}
              </dt>
              <dd className="mt-1 text-ink">
                {formatDateTime(transfer.flight_scheduled_arrival, locale)}
              </dd>
            </div>
            <div>
              <dt className="font-medium text-muted">
                {t("transfer.terminal")}
              </dt>
              <dd className="mt-1 text-ink">
                {transfer.flight_terminal ?? "--"}
              </dd>
            </div>
          </dl>
        </section>
      ) : null}

      <section className="grid gap-4 material-elevated rounded-panel p-4">
        <h3 className="text-base font-semibold text-ink">
          {t("transfer.assignment")}
        </h3>
        <dl className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className="font-medium text-muted">{t("roles.driver")}</dt>
            <dd className="mt-1 text-ink">
              {driver ? t("client.driverAssigned") : "--"}
            </dd>
          </div>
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
            <dt className="font-medium text-muted">
              {t("transfer.etaPickup")}
            </dt>
            <dd className="mt-1 text-ink">
              {formatDateTime(transfer.estimated_pickup_at, locale)}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-muted">
              {t("transfer.etaArrival")}
            </dt>
            <dd className="mt-1 text-ink">
              {formatDateTime(transfer.estimated_arrival_at, locale)}
            </dd>
          </div>
        </dl>
      </section>

      {canCancel ? <CancelTransferButton transferId={transfer.id} /> : null}

      <section className="grid gap-3 material-elevated rounded-panel p-4">
        <h3 className="text-base font-semibold text-ink">
          {t("transfer.history")}
        </h3>
        {context.history.length === 0 ? (
          <p className="text-sm text-muted">{t("transfer.noHistory")}</p>
        ) : (
          <div className="grid gap-2">
            {context.history.map((item) => (
              <div
                className="rounded-panel border border-line bg-surface px-3 py-2 text-sm"
                key={item.id}
              >
                <p className="font-medium text-ink">
                  {transferEventLabel(t, item.event_type)}
                </p>
                <p className="mt-1 text-muted">
                  {formatDateTime(item.created_at, locale)}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
