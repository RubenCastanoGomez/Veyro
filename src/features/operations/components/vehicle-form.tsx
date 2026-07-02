"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Car } from "lucide-react";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { createVehicleAction } from "@/features/operations/actions";
import type { ActionResult } from "@/features/operations/types";
import { useT } from "@/i18n/client";
import { statusLabel } from "@/i18n/labels";
import { createVehicleSchema } from "@/lib/validation/operations";

import { ActionMessage } from "./action-message";

type VehicleFormValues = z.input<typeof createVehicleSchema>;
type VehicleFormOutput = z.output<typeof createVehicleSchema>;

type VehicleFormProps = {
  eventId: string;
};

export function VehicleForm({ eventId }: VehicleFormProps) {
  const t = useT();
  const [result, setResult] = useState<ActionResult | null>(null);
  const [isPending, startTransition] = useTransition();
  const { handleSubmit, register, reset } = useForm<
    VehicleFormValues,
    unknown,
    VehicleFormOutput
  >({
    defaultValues: {
      capacity: 4,
      category: "standard",
      eventId,
      status: "available"
    },
    resolver: zodResolver(createVehicleSchema)
  });

  function onSubmit(values: VehicleFormOutput) {
    startTransition(async () => {
      const actionResult = await createVehicleAction({ ...values, eventId });
      setResult(actionResult);

      if (actionResult.status === "success") {
        reset({
          capacity: 4,
          category: "standard",
          eventId,
          status: "available"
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
          {t("vehicles.newTitle")}
        </h2>
        <p className="mt-1 text-sm text-muted">
          {t("vehicles.newDescription")}
        </p>
      </div>

      <input type="hidden" value={eventId} {...register("eventId")} />

      <div className="grid gap-4 md:grid-cols-2">
        <Input label={t("vehicles.plate")} required {...register("plate")} />
        <Input
          label={t("vehicles.category")}
          required
          {...register("category")}
        />
        <Input label={t("vehicles.make")} required {...register("make")} />
        <Input label={t("vehicles.model")} required {...register("model")} />
        <Input
          label={t("vehicles.capacity")}
          min={1}
          required
          type="number"
          {...register("capacity")}
        />
        <SelectField label={t("operations.status")} {...register("status")}>
          <option value="available">{statusLabel(t, "available")}</option>
          <option value="assigned">{statusLabel(t, "assigned")}</option>
          <option value="in_service">{statusLabel(t, "in_service")}</option>
          <option value="maintenance">{statusLabel(t, "maintenance")}</option>
          <option value="out_of_service">
            {statusLabel(t, "out_of_service")}
          </option>
        </SelectField>
      </div>

      <ActionMessage result={result} />

      <div>
        <Button disabled={isPending} type="submit">
          <Car className="h-4 w-4" aria-hidden="true" />
          {isPending ? t("common.saving") : t("vehicles.create")}
        </Button>
      </div>
    </form>
  );
}
