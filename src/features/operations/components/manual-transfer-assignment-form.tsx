"use client";

import { UserCheck } from "lucide-react";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/ui/select-field";
import { manualAssignTransferAction } from "@/features/operations/actions";
import type {
  ActionResult,
  DriverRow,
  TransferRow,
  VehicleRow
} from "@/features/operations/types";
import { useT } from "@/i18n/client";
import { statusLabel } from "@/i18n/labels";

import { ActionMessage } from "./action-message";

type ManualTransferAssignmentFormProps = {
  drivers: DriverRow[];
  transfer: TransferRow;
  vehicles: VehicleRow[];
};

export function ManualTransferAssignmentForm({
  drivers,
  transfer,
  vehicles
}: ManualTransferAssignmentFormProps) {
  const t = useT();
  const [result, setResult] = useState<ActionResult | null>(null);
  const [isPending, startTransition] = useTransition();
  const availableDrivers = drivers.filter(
    (driver) => driver.status !== "off_shift" && driver.status !== "incident"
  );
  const compatibleVehicles = vehicles.filter(
    (vehicle) => vehicle.capacity >= transfer.passenger_count
  );

  function onSubmit(formData: FormData) {
    startTransition(async () => {
      const actionResult = await manualAssignTransferAction({
        driverId: formData.get("driverId"),
        eventId: transfer.event_id,
        transferId: transfer.id,
        vehicleId: formData.get("vehicleId")
      });
      setResult(actionResult);
    });
  }

  const canAssign =
    availableDrivers.length > 0 &&
    compatibleVehicles.length > 0 &&
    !["completed", "cancelled", "rejected", "no_show"].includes(
      transfer.status
    );

  return (
    <form
      action={onSubmit}
      className="grid gap-4 material-elevated rounded-panel p-4"
    >
      <div>
        <h3 className="text-base font-semibold text-ink">
          {t("assignment.manual")}
        </h3>
        <p className="mt-1 text-sm text-muted">
          {t("assignment.manualDescription")}
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <SelectField
          defaultValue={transfer.assigned_driver_id ?? ""}
          disabled={!canAssign || isPending}
          label={t("operations.driver")}
          name="driverId"
          required
        >
          <option value="">{t("assignment.selectDriver")}</option>
          {availableDrivers.map((driver) => (
            <option key={driver.id} value={driver.id}>
              {driver.user_id.slice(0, 8)} · {statusLabel(t, driver.status)}
            </option>
          ))}
        </SelectField>
        <SelectField
          defaultValue={transfer.assigned_vehicle_id ?? ""}
          disabled={!canAssign || isPending}
          label={t("operations.vehicle")}
          name="vehicleId"
          required
        >
          <option value="">{t("assignment.selectVehicle")}</option>
          {compatibleVehicles.map((vehicle) => (
            <option key={vehicle.id} value={vehicle.id}>
              {vehicle.plate} · {vehicle.make} {vehicle.model} ·{" "}
              {vehicle.capacity} {t("operations.passengersShort")}
            </option>
          ))}
        </SelectField>
      </div>

      {!canAssign ? (
        <p className="text-sm font-medium text-warning">
          {t("assignment.noCompatibleCandidates")}
        </p>
      ) : null}

      <ActionMessage result={result} />

      <div>
        <Button disabled={!canAssign || isPending} type="submit">
          <UserCheck className="h-4 w-4" aria-hidden="true" />
          {isPending
            ? t("assignment.assigning")
            : t("assignment.assignTransfer")}
        </Button>
      </div>
    </form>
  );
}
