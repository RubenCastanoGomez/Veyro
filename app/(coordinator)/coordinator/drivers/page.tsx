import Link from "next/link";

import { StatusPill } from "@/components/ui/status-pill";
import { DriverInvitationActions } from "@/features/invitations/components/driver-invitation-actions";
import { DriverAssignmentForm } from "@/features/operations/components/driver-assignment-form";
import { DriverForm } from "@/features/operations/components/driver-form";
import { EmptyState } from "@/features/operations/components/empty-state";
import { EventSelector } from "@/features/operations/components/event-selector";
import { getCoordinatorTransfersContext } from "@/features/operations/queries";
import { statusLabel } from "@/i18n/labels";
import { getServerDictionary } from "@/i18n/server";
import { translate } from "@/i18n/dictionaries";

type DriversPageProps = {
  searchParams: Promise<{
    eventId?: string;
    status?: string;
  }>;
};

function shortId(value: string) {
  return `${value.slice(0, 8)}...`;
}

function formatDateTime(value: string | null, locale: string) {
  return value
    ? new Intl.DateTimeFormat(locale, {
        dateStyle: "short",
        timeStyle: "short"
      }).format(new Date(value))
    : "--";
}

function getLocationState(lastUpdatedAt: string | null) {
  if (!lastUpdatedAt) {
    return {
      labelKey: "driver.locationMissing",
      tone: "warning" as const
    };
  }

  const ageMinutes = (Date.now() - new Date(lastUpdatedAt).getTime()) / 60000;

  if (ageMinutes > 20) {
    return {
      labelKey: "driver.locationStale",
      tone: "danger" as const
    };
  }

  return {
    labelKey: "driver.locationActive",
    tone: "ok" as const
  };
}

export default async function CoordinatorDriversPage({
  searchParams
}: DriversPageProps) {
  const { eventId, status } = await searchParams;
  const { dictionary, locale } = await getServerDictionary();
  const t = (key: string, params?: Record<string, string | number>) =>
    translate(dictionary, key, params);
  const context = await getCoordinatorTransfersContext(eventId);
  const vehicleById = new Map(
    context.vehicles.map((vehicle) => [vehicle.id, vehicle])
  );
  const locationById = new Map(
    context.locations.map((location) => [location.id, location])
  );
  const selectedEvent = context.selectedEvent;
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
  const transferByDriverId = new Map(
    activeTransfers
      .filter((transfer) => transfer.assigned_driver_id)
      .map((transfer) => [transfer.assigned_driver_id ?? "", transfer])
  );
  const filteredDrivers = context.drivers.filter((driver) => {
    if (status === "available") {
      return ["available", "standby"].includes(driver.status);
    }

    if (status === "busy") {
      return [
        "reserved",
        "en_route_to_pickup",
        "waiting",
        "transporting",
        "incident"
      ].includes(driver.status);
    }

    if (status) {
      return driver.status === status;
    }

    return true;
  });

  return (
    <div className="grid gap-6">
      <section>
        <h2 className="text-2xl font-semibold text-ink">
          {t("roles.drivers")}
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
          {t("drivers.description")}
        </p>
      </section>

      <EventSelector
        basePath="/coordinator/drivers"
        events={context.events}
        selectedEventId={context.selectedEvent?.id ?? null}
      />

      {selectedEvent ? (
        <>
          <section className="grid gap-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-base font-semibold text-ink">
                {t("drivers.eventDrivers", { event: selectedEvent.name })}
              </h3>
              <a
                className="inline-flex h-10 items-center rounded-2xl border border-action/50 bg-action/10 px-3 text-sm font-semibold text-action"
                href="#add-driver"
              >
                {t("drivers.addDriver")}
              </a>
            </div>
            {context.drivers.length === 0 ? (
              <div className="grid gap-3">
                <EmptyState
                  description={t("drivers.emptyBody")}
                  title={t("drivers.emptyTitle")}
                />
                <a
                  className="justify-self-center rounded-2xl border border-action/50 bg-action/10 px-4 py-2 text-sm font-semibold text-action"
                  href="#add-driver"
                >
                  {t("drivers.addFirstDriver")}
                </a>
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {filteredDrivers.map((driver) => {
                  const vehicle = driver.assigned_vehicle_id
                    ? vehicleById.get(driver.assigned_vehicle_id)
                    : null;
                  const standby = driver.standby_location_id
                    ? locationById.get(driver.standby_location_id)
                    : null;
                  const locationState = getLocationState(
                    driver.last_location_updated_at
                  );
                  const transfer = transferByDriverId.get(driver.id) ?? null;

                  return (
                    <article
                      className="interactive-lift material-elevated rounded-panel p-4"
                      key={driver.id}
                    >
                      <div className="grid gap-3">
                        <div className="flex flex-wrap items-center gap-3">
                          <h4 className="font-semibold text-ink">
                            Driver {shortId(driver.user_id)}
                          </h4>
                          <StatusPill
                            tone={
                              driver.status === "available" ? "ok" : "neutral"
                            }
                          >
                            {statusLabel(t, driver.status)}
                          </StatusPill>
                          <StatusPill tone={locationState.tone}>
                            {t(locationState.labelKey)}
                          </StatusPill>
                        </div>
                        <dl className="grid gap-3 text-sm sm:grid-cols-2">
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
                              {t("status.standby")}
                            </dt>
                            <dd className="mt-1 text-ink">
                              {standby?.name ?? "--"}
                            </dd>
                          </div>
                          <div>
                            <dt className="font-medium text-muted">
                              {t("driver.shift")}
                            </dt>
                            <dd className="mt-1 text-ink">
                              {formatDateTime(driver.shift_started_at, locale)}{" "}
                              → {formatDateTime(driver.shift_ends_at, locale)}
                            </dd>
                          </div>
                          <div>
                            <dt className="font-medium text-muted">
                              {t("map.currentTransfer")}
                            </dt>
                            <dd className="mt-1 text-ink">
                              {transfer?.passenger_reference ?? "--"}
                            </dd>
                          </div>
                        </dl>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-medium text-muted">
                            {t("driver.lastUpdated")}:{" "}
                            {formatDateTime(
                              driver.last_location_updated_at,
                              locale
                            )}
                          </span>
                          <Link
                            className="font-semibold text-action"
                            href={`/coordinator/drivers/${driver.id}`}
                          >
                            {t("drivers.openDetail")}
                          </Link>
                        </div>
                      </div>

                      <details className="mt-4 rounded-2xl border border-line/70 bg-panel/60 p-3">
                        <summary className="cursor-pointer text-sm font-semibold text-ink">
                          {t("drivers.assignment")}
                        </summary>
                        <div className="mt-3">
                          <DriverAssignmentForm
                            driver={driver}
                            eventId={selectedEvent.id}
                            locations={context.locations}
                            vehicles={context.vehicles}
                          />
                        </div>
                      </details>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {context.driverInvitations.length > 0 ? (
            <section className="grid gap-3">
              <h3 className="text-base font-semibold text-ink">
                {t("invitations.driverInvitations")}
              </h3>
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {context.driverInvitations.map((invitation) => (
                  <article
                    className="material-elevated rounded-panel p-4"
                    key={invitation.id}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h4 className="truncate font-semibold text-ink">
                          {invitation.email}
                        </h4>
                        <p className="mt-1 text-xs font-medium text-muted">
                          {t("invitations.expires")}:{" "}
                          {formatDateTime(invitation.expires_at, locale)}
                        </p>
                      </div>
                      <StatusPill
                        tone={
                          invitation.status === "pending"
                            ? "warning"
                            : invitation.status === "accepted"
                              ? "ok"
                              : "neutral"
                        }
                      >
                        {t(`invitations.status.${invitation.status}`)}
                      </StatusPill>
                    </div>
                    <dl className="mt-4 grid gap-2 text-sm">
                      <div className="flex items-center justify-between gap-3">
                        <dt className="text-muted">
                          {t("invitations.delivery")}
                        </dt>
                        <dd className="font-semibold text-ink">
                          {t(
                            `invitations.deliveryStatus.${invitation.email_delivery_status}`
                          )}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <dt className="text-muted">
                          {t("invitations.lastSent")}
                        </dt>
                        <dd className="font-semibold text-ink">
                          {formatDateTime(invitation.last_sent_at, locale)}
                        </dd>
                      </div>
                    </dl>
                    {invitation.status === "pending" ||
                    invitation.status === "expired" ? (
                      <DriverInvitationActions
                        eventId={selectedEvent.id}
                        invitationId={invitation.id}
                      />
                    ) : null}
                  </article>
                ))}
              </div>
            </section>
          ) : null}

          <details
            className="material-glass-subtle liquid-edge rounded-glass p-4"
            id="add-driver"
          >
            <summary className="cursor-pointer text-base font-semibold text-ink">
              {t("drivers.addDriver")}
            </summary>
            <div className="mt-4">
              <DriverForm
                eventId={selectedEvent.id}
                locations={context.locations}
                vehicles={context.vehicles}
              />
            </div>
          </details>
        </>
      ) : null}
    </div>
  );
}
