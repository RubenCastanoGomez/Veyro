"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { MapPin } from "lucide-react";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { Textarea } from "@/components/ui/textarea";
import { createLocationAction } from "@/features/operations/actions";
import type { ActionResult } from "@/features/operations/types";
import { useT } from "@/i18n/client";
import { locationTypeLabel } from "@/i18n/labels";
import { createLocationSchema } from "@/lib/validation/operations";

import { ActionMessage } from "./action-message";

type LocationFormValues = z.input<typeof createLocationSchema>;
type LocationFormOutput = z.output<typeof createLocationSchema>;

type LocationFormProps = {
  eventId: string;
};

export function LocationForm({ eventId }: LocationFormProps) {
  const t = useT();
  const [result, setResult] = useState<ActionResult | null>(null);
  const [isPending, startTransition] = useTransition();
  const { handleSubmit, register, reset } = useForm<
    LocationFormValues,
    unknown,
    LocationFormOutput
  >({
    defaultValues: {
      eventId,
      isActive: true,
      type: "hotel"
    },
    resolver: zodResolver(createLocationSchema)
  });

  function onSubmit(values: LocationFormOutput) {
    startTransition(async () => {
      const actionResult = await createLocationAction({ ...values, eventId });
      setResult(actionResult);

      if (actionResult.status === "success") {
        reset({ eventId, isActive: true, type: "hotel" });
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
          {t("locations.newTitle")}
        </h2>
        <p className="mt-1 text-sm text-muted">
          {t("locations.newDescription")}
        </p>
      </div>

      <input type="hidden" value={eventId} {...register("eventId")} />

      <div className="grid gap-4 md:grid-cols-2">
        <Input label={t("common.name")} required {...register("name")} />
        <SelectField label={t("locations.type")} {...register("type")}>
          <option value="hotel">{locationTypeLabel(t, "hotel")}</option>
          <option value="airport">{locationTypeLabel(t, "airport")}</option>
          <option value="venue">{locationTypeLabel(t, "venue")}</option>
          <option value="standby">{locationTypeLabel(t, "standby")}</option>
          <option value="restaurant">
            {locationTypeLabel(t, "restaurant")}
          </option>
          <option value="parking">{locationTypeLabel(t, "parking")}</option>
          <option value="other">{locationTypeLabel(t, "other")}</option>
        </SelectField>
        <Input
          className="md:col-span-2"
          label={t("locations.address")}
          required
          {...register("address")}
        />
        <Input
          label={t("driver.latitude")}
          required
          step="any"
          type="number"
          {...register("latitude")}
        />
        <Input
          label={t("driver.longitude")}
          required
          step="any"
          type="number"
          {...register("longitude")}
        />
        <Textarea
          className="md:col-span-2"
          label={t("locations.instructions")}
          {...register("instructions")}
        />
        <label className="flex items-center gap-2 text-sm font-medium text-ink">
          <input
            className="h-4 w-4 rounded border-line text-action"
            type="checkbox"
            {...register("isActive")}
          />
          {t("common.active")}
        </label>
      </div>

      <ActionMessage result={result} />

      <div>
        <Button disabled={isPending} type="submit">
          <MapPin className="h-4 w-4" aria-hidden="true" />
          {isPending ? t("common.saving") : t("locations.create")}
        </Button>
      </div>
    </form>
  );
}
