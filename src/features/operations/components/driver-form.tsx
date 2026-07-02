"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { UserPlus } from "lucide-react";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { Textarea } from "@/components/ui/textarea";
import { createDriverInvitationAction } from "@/features/invitations/actions";
import type {
  ActionResult,
  LocationRow,
  VehicleRow
} from "@/features/operations/types";
import { useT } from "@/i18n/client";
import { standbyModeLabel, statusLabel } from "@/i18n/labels";
import { addDriverSchema } from "@/lib/validation/operations";

import { ActionMessage } from "./action-message";

type DriverFormValues = z.input<typeof addDriverSchema>;
type DriverFormOutput = z.output<typeof addDriverSchema>;

type DriverFormProps = {
  eventId: string;
  locations: LocationRow[];
  vehicles: VehicleRow[];
};

export function DriverForm({ eventId, locations, vehicles }: DriverFormProps) {
  const t = useT();
  const [result, setResult] = useState<ActionResult | null>(null);
  const [isPending, startTransition] = useTransition();
  const { handleSubmit, register, reset } = useForm<
    DriverFormValues,
    unknown,
    DriverFormOutput
  >({
    defaultValues: {
      eventId,
      preferredLocale: "en",
      standbyMode: "general_availability",
      status: "off_shift"
    },
    resolver: zodResolver(addDriverSchema)
  });
  const standbyLocations = locations.filter(
    (location) => location.type === "standby"
  );

  function onSubmit(values: DriverFormOutput) {
    startTransition(async () => {
      const actionResult = await createDriverInvitationAction({
        ...values,
        eventId
      });
      setResult(actionResult);

      if (actionResult.status === "success") {
        reset({
          eventId,
          preferredLocale: "en",
          standbyMode: "general_availability",
          status: "off_shift"
        });
      }
    });
  }

  return (
    <form
      className="grid gap-4 material-elevated rounded-panel p-4"
      onSubmit={handleSubmit(onSubmit)}
    >
      <div>
        <h2 className="text-base font-semibold text-ink">
          {t("drivers.addDriver")}
        </h2>
        <p className="mt-1 text-sm text-muted">{t("drivers.addDescription")}</p>
      </div>

      <input type="hidden" value={eventId} {...register("eventId")} />

      <div className="grid gap-4 md:grid-cols-2">
        <Input
          autoComplete="given-name"
          label={t("drivers.firstName")}
          required
          {...register("firstName")}
        />
        <Input
          autoComplete="family-name"
          label={t("drivers.lastName")}
          required
          {...register("lastName")}
        />
        <Input
          autoComplete="email"
          label={t("common.email")}
          required
          type="email"
          {...register("email")}
        />
        <Input
          autoComplete="tel"
          label={t("drivers.phone")}
          type="tel"
          {...register("phone")}
        />
        <Input
          label={t("drivers.internalCode")}
          {...register("internalCode")}
        />
        <SelectField
          label={t("invitations.preferredLanguage")}
          {...register("preferredLocale")}
        >
          <option value="en">{t("common.english")}</option>
          <option value="es">{t("common.spanish")}</option>
        </SelectField>
        <SelectField label={t("drivers.initialStatus")} {...register("status")}>
          <option value="off_shift">{statusLabel(t, "off_shift")}</option>
          <option value="available">{statusLabel(t, "available")}</option>
          <option value="standby">{statusLabel(t, "standby")}</option>
          <option value="offline">{statusLabel(t, "offline")}</option>
        </SelectField>
        <SelectField
          label={t("drivers.assignedVehicle")}
          {...register("assignedVehicleId")}
        >
          <option value="">{t("drivers.noVehicle")}</option>
          {vehicles.map((vehicle) => (
            <option key={vehicle.id} value={vehicle.id}>
              {vehicle.plate} · {vehicle.make} {vehicle.model}
            </option>
          ))}
        </SelectField>
        <SelectField
          label={t("drivers.standbyLocation")}
          {...register("standbyLocationId")}
        >
          <option value="">{t("drivers.noStandby")}</option>
          {standbyLocations.map((location) => (
            <option key={location.id} value={location.id}>
              {location.name}
            </option>
          ))}
        </SelectField>
        <SelectField
          label={t("drivers.standbyMode")}
          {...register("standbyMode")}
        >
          <option value="general_availability">
            {standbyModeLabel(t, "general_availability")}
          </option>
          <option value="shuttle_rotation">
            {standbyModeLabel(t, "shuttle_rotation")}
          </option>
          <option value="scheduled_pickup">
            {standbyModeLabel(t, "scheduled_pickup")}
          </option>
        </SelectField>
        <Input
          label={t("drivers.standbyRoute")}
          {...register("standbyRouteDescription")}
        />
        <Input
          label={t("drivers.shuttleFrequency")}
          min={1}
          type="number"
          {...register("standbyFrequencyMinutes")}
        />
        <Input
          label={t("drivers.shiftStart")}
          type="datetime-local"
          {...register("shiftStartedAt")}
        />
        <Input
          label={t("drivers.shiftEnd")}
          type="datetime-local"
          {...register("shiftEndsAt")}
        />
        <Input
          className="md:col-span-2"
          label={t("drivers.standbyInstructions")}
          {...register("standbyInstructions")}
        />
        <Textarea
          className="md:col-span-2"
          label={t("drivers.notes")}
          {...register("notes")}
        />
      </div>

      <ActionMessage result={result} />

      <div>
        <Button disabled={isPending} type="submit">
          <UserPlus className="h-4 w-4" aria-hidden="true" />
          {isPending ? t("drivers.addingDriver") : t("drivers.inviteDriver")}
        </Button>
      </div>
    </form>
  );
}
