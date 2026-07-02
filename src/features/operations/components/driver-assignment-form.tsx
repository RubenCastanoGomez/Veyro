"use client";

import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/ui/select-field";
import {
  assignDriverStandbyAction,
  assignDriverVehicleAction
} from "@/features/operations/actions";
import type {
  ActionResult,
  DriverRow,
  LocationRow,
  VehicleRow
} from "@/features/operations/types";
import { useT } from "@/i18n/client";

import { ActionMessage } from "./action-message";

type DriverAssignmentFormProps = {
  driver: DriverRow;
  eventId: string;
  locations: LocationRow[];
  vehicles: VehicleRow[];
};

export function DriverAssignmentForm({
  driver,
  eventId,
  locations,
  vehicles
}: DriverAssignmentFormProps) {
  const t = useT();
  const [result, setResult] = useState<ActionResult | null>(null);
  const [isPending, startTransition] = useTransition();
  const standbyLocations = locations.filter(
    (location) => location.type === "standby"
  );

  function onVehicleChange(formData: FormData) {
    startTransition(async () => {
      const actionResult = await assignDriverVehicleAction({
        driverId: driver.id,
        eventId,
        vehicleId: formData.get("vehicleId")
      });
      setResult(actionResult);
    });
  }

  function onStandbyChange(formData: FormData) {
    startTransition(async () => {
      const actionResult = await assignDriverStandbyAction({
        driverId: driver.id,
        eventId,
        standbyLocationId: formData.get("standbyLocationId")
      });
      setResult(actionResult);
    });
  }

  return (
    <div className="grid gap-3">
      <form action={onVehicleChange} className="grid gap-2">
        <SelectField
          defaultValue={driver.assigned_vehicle_id ?? ""}
          disabled={isPending}
          label={t("operations.vehicle")}
          name="vehicleId"
        >
          <option value="">{t("drivers.noVehicle")}</option>
          {vehicles.map((vehicle) => (
            <option key={vehicle.id} value={vehicle.id}>
              {vehicle.plate} · {vehicle.make} {vehicle.model}
            </option>
          ))}
        </SelectField>
        <Button
          disabled={isPending}
          size="sm"
          type="submit"
          variant="secondary"
        >
          {t("drivers.updateVehicle")}
        </Button>
      </form>

      <form action={onStandbyChange} className="grid gap-2">
        <SelectField
          defaultValue={driver.standby_location_id ?? ""}
          disabled={isPending}
          label={t("status.standby")}
          name="standbyLocationId"
        >
          <option value="">{t("drivers.noStandby")}</option>
          {standbyLocations.map((location) => (
            <option key={location.id} value={location.id}>
              {location.name}
            </option>
          ))}
        </SelectField>
        <Button
          disabled={isPending}
          size="sm"
          type="submit"
          variant="secondary"
        >
          {t("drivers.updateStandby")}
        </Button>
      </form>

      <ActionMessage result={result} />
    </div>
  );
}
