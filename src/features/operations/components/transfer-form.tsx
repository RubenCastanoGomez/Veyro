"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Send } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";
import type { z } from "zod";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { Textarea } from "@/components/ui/textarea";
import { createTransferAction } from "@/features/operations/actions";
import { TRANSFER_NOTES_MAX_LENGTH } from "@/features/operations/transfer-notes";
import type { ActionResult, LocationRow } from "@/features/operations/types";
import { useT } from "@/i18n/client";
import { locationTypeLabel, priorityLabel } from "@/i18n/labels";
import { createTransferSchema } from "@/lib/validation/operations";

import { ActionMessage } from "./action-message";

type TransferFormValues = z.input<typeof createTransferSchema>;
type TransferFormOutput = z.output<typeof createTransferSchema>;

type TransferFormProps = {
  eventId: string;
  locations: LocationRow[];
};

export function TransferForm({ eventId, locations }: TransferFormProps) {
  const t = useT();
  const router = useRouter();
  const [result, setResult] = useState<ActionResult | null>(null);
  const [isPending, startTransition] = useTransition();
  const {
    control,
    formState: { errors },
    handleSubmit,
    register,
    reset
  } = useForm<TransferFormValues, unknown, TransferFormOutput>({
    defaultValues: {
      eventId,
      fitsStandardVehicle: "yes",
      isFlightRelated: false,
      luggageCount: 0,
      notes: "",
      passengerCount: 1,
      pickupMode: "now",
      priority: "normal"
    },
    resolver: zodResolver(createTransferSchema)
  });
  const pickupMode = useWatch({
    control,
    name: "pickupMode"
  });
  const isFlightRelated = useWatch({
    control,
    name: "isFlightRelated"
  });
  const notes = useWatch({
    control,
    name: "notes"
  });

  function onSubmit(values: TransferFormOutput) {
    startTransition(async () => {
      const actionResult = await createTransferAction({ ...values, eventId });
      setResult(actionResult);

      if (actionResult.status === "success" && actionResult.id) {
        reset({
          eventId,
          fitsStandardVehicle: "yes",
          isFlightRelated: false,
          luggageCount: 0,
          notes: "",
          passengerCount: 1,
          pickupMode: "now",
          priority: "normal"
        });
        router.push(`/client/transfers/${actionResult.id}`);
      }
    });
  }

  const hasEnoughLocations = locations.length >= 2;

  return (
    <form
      className="grid gap-4 material-elevated rounded-panel p-4"
      onSubmit={handleSubmit(onSubmit)}
    >
      <div>
        <h2 className="text-base font-semibold text-ink">
          {t("transfer.requestTitle")}
        </h2>
        <p className="mt-1 text-sm text-muted">
          {t("transfer.requestDescription")}
        </p>
      </div>

      <input type="hidden" value={eventId} {...register("eventId")} />

      <div className="grid gap-4 md:grid-cols-2">
        <Input
          className="md:col-span-2"
          label={t("transfer.passengerReference")}
          required
          {...register("passengerReference")}
        />
        <SelectField
          disabled={!hasEnoughLocations}
          label={t("operations.origin")}
          required
          {...register("originLocationId")}
        >
          <option value="">{t("transfer.selectOrigin")}</option>
          {locations.map((location) => (
            <option key={location.id} value={location.id}>
              {location.name} · {locationTypeLabel(t, location.type)}
            </option>
          ))}
        </SelectField>
        <SelectField
          disabled={!hasEnoughLocations}
          label={t("operations.destination")}
          required
          {...register("destinationLocationId")}
        >
          <option value="">{t("transfer.selectDestination")}</option>
          {locations.map((location) => (
            <option key={location.id} value={location.id}>
              {location.name} · {locationTypeLabel(t, location.type)}
            </option>
          ))}
        </SelectField>
        <Input
          label={t("transfer.passengers")}
          min={1}
          required
          type="number"
          {...register("passengerCount")}
        />
        <Input
          label={t("transfer.luggage")}
          min={0}
          required
          type="number"
          {...register("luggageCount")}
        />
        <SelectField
          className="md:col-span-2"
          label={t("transfer.fitsStandardVehicle")}
          {...register("fitsStandardVehicle")}
        >
          <option value="yes">{t("common.yes")}</option>
          <option value="no">{t("common.no")}</option>
          <option value="unsure">{t("transfer.unsure")}</option>
        </SelectField>
        <SelectField label={t("transfer.priority")} {...register("priority")}>
          <option value="normal">{priorityLabel(t, "normal")}</option>
          <option value="high">{priorityLabel(t, "high")}</option>
          <option value="vip">{priorityLabel(t, "vip")}</option>
          <option value="urgent">{priorityLabel(t, "urgent")}</option>
        </SelectField>
        <SelectField label={t("transfer.when")} {...register("pickupMode")}>
          <option value="now">{t("transfer.now")}</option>
          <option value="scheduled">{t("transfer.scheduled")}</option>
        </SelectField>
        <Input
          disabled={pickupMode !== "scheduled"}
          label={t("transfer.dateTime")}
          type="datetime-local"
          {...register("requestedPickupAt")}
        />
        <SelectField
          className="md:col-span-2"
          label={t("transfer.flightRelated")}
          {...register("isFlightRelated")}
        >
          <option value="false">{t("common.no")}</option>
          <option value="true">{t("common.yes")}</option>
        </SelectField>
        {isFlightRelated === true || isFlightRelated === "true" ? (
          <>
            <Input
              label={t("transfer.flightNumber")}
              required
              {...register("flightNumber")}
            />
            <Input label={t("transfer.airline")} {...register("airline")} />
            <Input
              label={t("transfer.flightScheduledArrival")}
              type="datetime-local"
              {...register("flightScheduledArrival")}
            />
            <Input
              label={t("transfer.terminal")}
              {...register("flightTerminal")}
            />
            <Input
              className="md:col-span-2"
              label={t("transfer.flightOrigin")}
              {...register("flightOrigin")}
            />
          </>
        ) : null}
        <div className="grid gap-2 md:col-span-2">
          <Textarea
            error={
              typeof errors.notes?.message === "string"
                ? t(errors.notes.message)
                : undefined
            }
            label={t("transfer.additionalNotes")}
            maxLength={TRANSFER_NOTES_MAX_LENGTH}
            placeholder={t("transfer.notesPlaceholder")}
            {...register("notes")}
          />
          <div className="flex flex-col gap-1 text-xs text-muted sm:flex-row sm:items-center sm:justify-between">
            <span>{t("transfer.notesDescription")}</span>
            <span className="shrink-0">
              {t("transfer.noteCharacterCount", {
                count: typeof notes === "string" ? notes.length : 0,
                max: TRANSFER_NOTES_MAX_LENGTH
              })}
            </span>
          </div>
        </div>
      </div>

      {!hasEnoughLocations ? (
        <p className="text-sm font-medium text-warning">
          {t("transfer.needsTwoLocations")}
        </p>
      ) : null}

      <ActionMessage result={result} />

      <div>
        <Button disabled={isPending || !hasEnoughLocations} type="submit">
          <Send className="h-4 w-4" aria-hidden="true" />
          {isPending ? t("transfer.requesting") : t("transfer.requestTitle")}
        </Button>
      </div>
    </form>
  );
}
