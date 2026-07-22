import Link from "next/link";
import { notFound } from "next/navigation";

import { AutoAssignTransferButton } from "@/features/operations/components/auto-assign-transfer-button";
import { ManualTransferAssignmentForm } from "@/features/operations/components/manual-transfer-assignment-form";
import { RejectTransferButton } from "@/features/operations/components/reject-transfer-button";
import { TransferNotesPanel } from "@/features/operations/components/transfer-notes-panel";
import { TransferStatusPill } from "@/features/operations/components/transfer-status-pill";
import { normalizeAssignmentFailureReason } from "@/features/operations/assignment-reasons";
import { getTransferDetailsContext } from "@/features/operations/queries";
import { translate } from "@/i18n/dictionaries";
import { priorityLabel, transferEventLabel } from "@/i18n/labels";
import { getServerDictionary } from "@/i18n/server";

type CoordinatorTransferDetailPageProps = {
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

export default async function CoordinatorTransferDetailPage({
  params
}: CoordinatorTransferDetailPageProps) {
  const { transferId } = await params;
  const { dictionary, locale } = await getServerDictionary();
  const t = (key: string, params?: Record<string, string | number>) =>
    translate(dictionary, key, params);
  const assignmentReasonLabel = (reason: string) =>
    t(`assignmentReasons.${normalizeAssignmentFailureReason(reason)}`);
  const context = await getTransferDetailsContext(transferId);

  if (!context.transfer) {
    notFound();
  }

  const transfer = context.transfer;
  const locationById = new Map(
    context.locations.map((location) => [location.id, location])
  );
  const driver = transfer.assigned_driver_id
    ? context.drivers.find((item) => item.id === transfer.assigned_driver_id)
    : null;
  const vehicle = transfer.assigned_vehicle_id
    ? context.vehicles.find((item) => item.id === transfer.assigned_vehicle_id)
    : null;
  const assignmentMetadata =
    transfer.assignment_metadata &&
    typeof transfer.assignment_metadata === "object" &&
    !Array.isArray(transfer.assignment_metadata)
      ? transfer.assignment_metadata
      : null;
  const assignmentExplanation = Array.isArray(assignmentMetadata?.explanation)
    ? assignmentMetadata.explanation.filter(
        (item): item is string => typeof item === "string"
      )
    : [];
  const locationAgeMinutes =
    typeof assignmentMetadata?.locationAgeMinutes === "number"
      ? assignmentMetadata.locationAgeMinutes
      : null;
  const pickupMarginMinutes =
    typeof assignmentMetadata?.marginBeforePickupMinutes === "number"
      ? assignmentMetadata.marginBeforePickupMinutes
      : null;
  const serviceRouteMetadata =
    assignmentMetadata?.serviceRoute &&
    typeof assignmentMetadata.serviceRoute === "object" &&
    !Array.isArray(assignmentMetadata.serviceRoute)
      ? assignmentMetadata.serviceRoute
      : null;
  const trafficDelaySeconds =
    typeof serviceRouteMetadata?.trafficDelaySeconds === "number"
      ? serviceRouteMetadata.trafficDelaySeconds
      : null;
  const fallbackReason =
    typeof serviceRouteMetadata?.fallbackReason === "string"
      ? serviceRouteMetadata.fallbackReason
      : null;
  const assignmentScore =
    typeof transfer.assignment_score === "number" &&
    Number.isFinite(transfer.assignment_score)
      ? transfer.assignment_score
      : null;
  const routingDistanceMeters =
    typeof transfer.routing_distance_meters === "number" &&
    Number.isFinite(transfer.routing_distance_meters)
      ? transfer.routing_distance_meters
      : null;
  const routingDurationSeconds =
    typeof transfer.routing_duration_seconds === "number" &&
    Number.isFinite(transfer.routing_duration_seconds)
      ? transfer.routing_duration_seconds
      : null;
  const originName =
    locationById.get(transfer.origin_location_id)?.name ?? "--";
  const destinationName =
    locationById.get(transfer.destination_location_id)?.name ?? "--";

  return (
    <div className="grid gap-6">
      <section className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <TransferStatusPill status={transfer.status} />
          <h2 className="mt-3 text-2xl font-semibold text-ink">
            Transfer {transfer.passenger_reference}
          </h2>
          <p className="mt-2 text-sm leading-6 text-muted">
            {t("transfer.detailDescription")}
          </p>
        </div>
        <Link
          className="inline-flex h-11 items-center justify-center rounded-panel border border-line bg-panel/86 px-4 text-sm font-medium text-ink shadow-soft"
          href={`/coordinator/transfers?eventId=${transfer.event_id}`}
        >
          {t("common.back")}
        </Link>
      </section>

      <section className="grid gap-4 material-elevated rounded-panel p-4">
        <h3 className="text-base font-semibold text-ink">
          {t("transfer.request")}
        </h3>
        <dl className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className="font-medium text-muted">{t("operations.origin")}</dt>
            <dd className="mt-1 text-ink">{originName}</dd>
          </div>
          <div>
            <dt className="font-medium text-muted">
              {t("operations.destination")}
            </dt>
            <dd className="mt-1 text-ink">{destinationName}</dd>
          </div>
          <div>
            <dt className="font-medium text-muted">
              {t("transfer.requestedPickup")}
            </dt>
            <dd className="mt-1 text-ink">
              {formatDateTime(transfer.requested_pickup_at, locale)}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-muted">{t("transfer.priority")}</dt>
            <dd className="mt-1 text-ink">
              {priorityLabel(t, transfer.priority)}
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
            <dt className="font-medium text-muted">{t("transfer.review")}</dt>
            <dd className="mt-1 text-ink">
              {transfer.requires_capacity_review
                ? t("transfer.capacityReviewRequired")
                : t("transfer.capacityReviewNotRequired")}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-muted">{t("transfer.client")}</dt>
            <dd className="mt-1 text-ink">{transfer.client_id}</dd>
          </div>
          <div>
            <dt className="font-medium text-muted">{t("roles.driver")}</dt>
            <dd className="mt-1 text-ink">{driver?.user_id ?? "--"}</dd>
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
        </dl>
      </section>

      <TransferNotesPanel
        canEdit
        initialNotes={transfer.notes}
        key={`${transfer.id}:${transfer.notes ?? ""}`}
        transferId={transfer.id}
      />

      {transfer.is_flight_related ? (
        <section className="grid gap-4 material-elevated rounded-panel p-4">
          <h3 className="text-base font-semibold text-ink">
            {t("transfer.flightInfo")}
          </h3>
          <dl className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <dt className="font-medium text-muted">{t("transfer.number")}</dt>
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
            <div>
              <dt className="font-medium text-muted">
                {t("transfer.flightOrigin")}
              </dt>
              <dd className="mt-1 text-ink">
                {transfer.flight_origin ?? "--"}
              </dd>
            </div>
          </dl>
        </section>
      ) : null}

      <section
        className="grid scroll-mt-28 gap-3 material-elevated rounded-panel p-4"
        id="assignment"
      >
        <div>
          <h3 className="text-base font-semibold text-ink">
            {t("transfer.autoAssignment")}
          </h3>
          <p className="mt-1 text-sm text-muted">
            {t("transfer.autoAssignmentBody")}
          </p>
        </div>
        <AutoAssignTransferButton transfer={transfer} />
        {transfer.assignment_type !== "manual" && assignmentScore !== null ? (
          <div className="grid gap-3 border-t border-line pt-3">
            <h4 className="text-sm font-semibold text-ink">
              {t("assignment.decision")}
            </h4>
            <dl className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <dt className="font-medium text-muted">
                  {t("assignment.score")}
                </dt>
                <dd className="mt-1 text-ink">
                  {new Intl.NumberFormat(locale, {
                    maximumFractionDigits: 2
                  }).format(assignmentScore)}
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
              <div>
                <dt className="font-medium text-muted">
                  {t("assignment.routeEstimate")}
                </dt>
                <dd className="mt-1 text-ink">
                  {routingDistanceMeters !== null
                    ? t("assignment.kilometres", {
                        value: new Intl.NumberFormat(locale, {
                          maximumFractionDigits: 1
                        }).format(routingDistanceMeters / 1000)
                      })
                    : "--"}
                  {routingDurationSeconds !== null
                    ? ` · ${t("assignment.minutes", {
                        value: Math.ceil(routingDurationSeconds / 60)
                      })}`
                    : ""}
                </dd>
              </div>
              <div>
                <dt className="font-medium text-muted">
                  {t("assignment.routingProvider")}
                </dt>
                <dd className="mt-1 text-ink">
                  {transfer.routing_provider ?? "--"}
                </dd>
              </div>
              <div>
                <dt className="font-medium text-muted">
                  {t("assignment.trafficDelay")}
                </dt>
                <dd className="mt-1 text-ink">
                  {trafficDelaySeconds === null
                    ? "--"
                    : t("assignment.minutes", {
                        value: Math.ceil(trafficDelaySeconds / 60)
                      })}
                </dd>
              </div>
              <div>
                <dt className="font-medium text-muted">
                  {t("assignment.locationAge")}
                </dt>
                <dd className="mt-1 text-ink">
                  {locationAgeMinutes === null
                    ? "--"
                    : t("assignment.minutes", {
                        value: Math.ceil(locationAgeMinutes)
                      })}
                </dd>
              </div>
              <div>
                <dt className="font-medium text-muted">
                  {t("assignment.pickupMargin")}
                </dt>
                <dd className="mt-1 text-ink">
                  {pickupMarginMinutes === null
                    ? "--"
                    : t("assignment.minutes", {
                        value: Math.floor(pickupMarginMinutes)
                      })}
                </dd>
              </div>
            </dl>
            {assignmentExplanation.length > 0 ? (
              <div>
                <p className="text-sm font-medium text-muted">
                  {t("assignment.decisionReasons")}
                </p>
                <ul className="mt-2 grid gap-1 text-sm text-ink sm:grid-cols-2">
                  {assignmentExplanation.map((reason) => (
                    <li key={reason}>{t(`assignmentExplanation.${reason}`)}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            {fallbackReason ? (
              <p className="rounded-panel border border-amber-200 bg-amber-500/10 px-3 py-2 text-sm font-medium text-warning">
                {t("assignment.routingFallback")}:{" "}
                {assignmentReasonLabel(fallbackReason)}
              </p>
            ) : null}
          </div>
        ) : null}
        {transfer.reassignment_reason ? (
          <p className="rounded-panel border border-amber-200 bg-amber-500/10 px-3 py-2 text-sm font-medium text-warning">
            {t("transfer.lastFailure")}:{" "}
            {assignmentReasonLabel(transfer.reassignment_reason)}
          </p>
        ) : null}
      </section>

      {transfer.status === "needs_attention" ? (
        <section
          className="grid scroll-mt-28 gap-3 material-elevated rounded-panel border border-danger/25 p-4"
          id="reject-transfer"
        >
          <div>
            <h3 className="text-base font-semibold text-ink">
              {t("transfer.rejectThisTransfer")}
            </h3>
            <p className="mt-1 text-sm text-muted">
              {t("transfer.rejectDescription")}
            </p>
          </div>
          <RejectTransferButton
            attentionReason={
              transfer.reassignment_reason
                ? assignmentReasonLabel(transfer.reassignment_reason)
                : null
            }
            destinationName={destinationName}
            originName={originName}
            passengerReference={transfer.passenger_reference}
            pickupLabel={formatDateTime(transfer.requested_pickup_at, locale)}
            transferId={transfer.id}
          />
        </section>
      ) : null}

      {transfer.status === "rejected" ? (
        <section className="grid gap-3 rounded-panel border border-danger/30 bg-rose-500/10 p-4">
          <h3 className="text-base font-semibold text-danger">
            {t("transfer.transferRejected")}
          </h3>
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="font-medium text-muted">
                {t("transfer.rejectionReason")}
              </dt>
              <dd className="mt-1 text-ink">
                {transfer.rejection_reason
                  ? t(`transfer.rejectionReasons.${transfer.rejection_reason}`)
                  : "--"}
              </dd>
            </div>
            <div>
              <dt className="font-medium text-muted">
                {t("transfer.rejectedAt")}
              </dt>
              <dd className="mt-1 text-ink">
                {formatDateTime(transfer.rejected_at, locale)}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="font-medium text-muted">
                {t("transfer.rejectionNote")}
              </dt>
              <dd className="mt-1 whitespace-pre-wrap text-ink">
                {transfer.rejection_note ?? "--"}
              </dd>
            </div>
            <div>
              <dt className="font-medium text-muted">
                {t("transfer.clientNotification")}
              </dt>
              <dd className="mt-1 text-ink">
                {transfer.client_notification_status === "sent"
                  ? t("transfer.clientNotified")
                  : t("transfer.clientNotificationPending")}
              </dd>
            </div>
          </dl>
        </section>
      ) : null}

      <ManualTransferAssignmentForm
        drivers={context.drivers}
        transfer={transfer}
        vehicles={context.vehicles}
      />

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
