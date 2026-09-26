"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { TriangleAlert } from "lucide-react";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";

import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/ui/select-field";
import { Textarea } from "@/components/ui/textarea";
import { createIncidentAction } from "@/features/operations/actions";
import type { ActionResult } from "@/features/operations/types";
import { useT } from "@/i18n/client";
import { createIncidentSchema } from "@/lib/validation/operations";

import { ActionMessage } from "./action-message";

type IncidentReportFormProps = {
  driverId: string;
  eventId: string;
  transferId?: string | null;
};

type IncidentReportValues = z.input<typeof createIncidentSchema>;
type IncidentReportOutput = z.output<typeof createIncidentSchema>;

export function IncidentReportForm({
  driverId,
  eventId,
  transferId
}: IncidentReportFormProps) {
  const t = useT();
  const [result, setResult] = useState<ActionResult | null>(null);
  const [isPending, startTransition] = useTransition();
  const { handleSubmit, register, reset } = useForm<
    IncidentReportValues,
    unknown,
    IncidentReportOutput
  >({
    defaultValues: {
      description: "",
      driverId,
      eventId,
      transferId: transferId ?? "",
      type: "delay"
    },
    resolver: zodResolver(createIncidentSchema)
  });

  function onSubmit(values: IncidentReportOutput) {
    startTransition(async () => {
      const actionResult = await createIncidentAction(values);
      setResult(actionResult);

      if (actionResult.status === "success") {
        reset({
          description: "",
          driverId,
          eventId,
          transferId: transferId ?? "",
          type: "delay"
        });
      }
    });
  }

  return (
    <form className="grid gap-4" onSubmit={handleSubmit(onSubmit)}>
      <input type="hidden" {...register("driverId")} />
      <input type="hidden" {...register("eventId")} />
      <input type="hidden" {...register("transferId")} />

      <div className="grid gap-4 sm:grid-cols-[220px_1fr]">
        <SelectField label={t("locations.type")} {...register("type")}>
          <option value="delay">{t("incidentTypes.delay")}</option>
          <option value="vehicle_issue">
            {t("incidentTypes.vehicle_issue")}
          </option>
          <option value="route_issue">{t("incidentTypes.route_issue")}</option>
          <option value="passenger_issue">
            {t("incidentTypes.passenger_issue")}
          </option>
          <option value="medical">{t("incidentTypes.medical")}</option>
          <option value="other">{t("incidentTypes.other")}</option>
        </SelectField>
        <Textarea
          label={t("incident.description")}
          placeholder={t("incident.descriptionPlaceholder")}
          {...register("description")}
        />
        <p className="text-xs leading-5 text-muted">
          {t("common.sensitiveInfoHint")}
        </p>
      </div>

      <ActionMessage result={result} />

      <div>
        <Button disabled={isPending} size="lg" type="submit" variant="danger">
          <TriangleAlert className="h-5 w-5" aria-hidden="true" />
          {isPending ? t("common.sending") : t("driver.reportIncident")}
        </Button>
      </div>
    </form>
  );
}
