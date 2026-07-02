import { CarFront } from "lucide-react";
import Link from "next/link";

import { StatusPill } from "@/components/ui/status-pill";
import { EmptyState } from "@/features/operations/components/empty-state";
import { EventSelector } from "@/features/operations/components/event-selector";
import { VehicleForm } from "@/features/operations/components/vehicle-form";
import { getCoordinatorEventContext } from "@/features/operations/queries";
import { statusLabel } from "@/i18n/labels";
import { getServerDictionary } from "@/i18n/server";
import { translate } from "@/i18n/dictionaries";

type VehiclesPageProps = {
  searchParams: Promise<{
    eventId?: string;
    status?: string;
  }>;
};

function shortId(value: string) {
  return `${value.slice(0, 8)}...`;
}

export default async function CoordinatorVehiclesPage({
  searchParams
}: VehiclesPageProps) {
  const { eventId, status } = await searchParams;
  const { dictionary } = await getServerDictionary();
  const t = (key: string, params?: Record<string, string | number>) =>
    translate(dictionary, key, params);
  const context = await getCoordinatorEventContext(eventId);
  const driverById = new Map(
    context.drivers.map((driver) => [driver.id, driver])
  );
  const filteredVehicles = context.vehicles.filter((vehicle) =>
    status ? vehicle.status === status : true
  );

  return (
    <div className="grid gap-6">
      <section>
        <h2 className="text-2xl font-semibold text-ink">
          {t("roles.vehicles")}
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
          {t("vehicles.description")}
        </p>
      </section>

      <EventSelector
        basePath="/coordinator/vehicles"
        events={context.events}
        selectedEventId={context.selectedEvent?.id ?? null}
      />

      {context.selectedEvent ? (
        <>
          <section className="grid gap-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-base font-semibold text-ink">
                {t("vehicles.eventVehicles", {
                  event: context.selectedEvent.name
                })}
              </h3>
              <a
                className="inline-flex h-10 items-center rounded-2xl border border-action/50 bg-action/10 px-3 text-sm font-semibold text-action"
                href="#create-vehicle"
              >
                {t("vehicles.create")}
              </a>
            </div>
            {context.vehicles.length === 0 ? (
              <div className="grid gap-3">
                <EmptyState
                  description={t("vehicles.emptyBody")}
                  title={t("vehicles.emptyTitle")}
                />
                <a
                  className="justify-self-center rounded-2xl border border-action/50 bg-action/10 px-4 py-2 text-sm font-semibold text-action"
                  href="#create-vehicle"
                >
                  {t("vehicles.createFirst")}
                </a>
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {filteredVehicles.map((vehicle) => {
                  const driver = vehicle.current_driver_id
                    ? driverById.get(vehicle.current_driver_id)
                    : null;

                  return (
                    <Link
                      className="interactive-lift material-elevated rounded-panel p-4"
                      href={`/coordinator/vehicles/${vehicle.id}`}
                      key={vehicle.id}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-lg font-semibold text-ink">
                            {vehicle.plate}
                          </p>
                          <p className="mt-1 text-sm text-muted">
                            {vehicle.make} {vehicle.model}
                          </p>
                        </div>
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-line/70 bg-surface/70 text-action">
                          <CarFront className="h-4 w-4" aria-hidden="true" />
                        </span>
                      </div>
                      <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                        <div>
                          <dt className="font-medium text-muted">
                            {t("vehicles.capacity")}
                          </dt>
                          <dd className="mt-1 text-ink">{vehicle.capacity}</dd>
                        </div>
                        <div>
                          <dt className="font-medium text-muted">
                            {t("vehicles.category")}
                          </dt>
                          <dd className="mt-1 text-ink">{vehicle.category}</dd>
                        </div>
                        <div className="col-span-2">
                          <dt className="font-medium text-muted">
                            {t("operations.driver")}
                          </dt>
                          <dd className="mt-1 text-ink">
                            {driver
                              ? `Driver ${shortId(driver.user_id)}`
                              : "--"}
                          </dd>
                        </div>
                      </dl>
                      <div className="mt-4">
                        <StatusPill
                          tone={vehicle.status === "available" ? "ok" : "info"}
                        >
                          {statusLabel(t, vehicle.status)}
                        </StatusPill>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>

          <details
            className="material-glass-subtle liquid-edge rounded-glass p-4"
            id="create-vehicle"
          >
            <summary className="cursor-pointer text-base font-semibold text-ink">
              {t("vehicles.create")}
            </summary>
            <div className="mt-4">
              <VehicleForm eventId={context.selectedEvent.id} />
            </div>
          </details>
        </>
      ) : null}
    </div>
  );
}
