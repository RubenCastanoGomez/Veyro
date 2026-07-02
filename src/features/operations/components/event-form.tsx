"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CalendarPlus } from "lucide-react";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { createEventAction } from "@/features/operations/actions";
import type { ActionResult } from "@/features/operations/types";
import { useT } from "@/i18n/client";
import { statusLabel } from "@/i18n/labels";
import { createEventSchema } from "@/lib/validation/operations";

import { ActionMessage } from "./action-message";

type EventFormValues = z.input<typeof createEventSchema>;
type EventFormOutput = z.output<typeof createEventSchema>;

export function EventForm() {
  const t = useT();
  const [result, setResult] = useState<ActionResult | null>(null);
  const [isPending, startTransition] = useTransition();
  const { handleSubmit, register, reset } = useForm<
    EventFormValues,
    unknown,
    EventFormOutput
  >({
    defaultValues: {
      organizationName: "Veyro Operations",
      status: "active",
      timezone: "Europe/Madrid"
    },
    resolver: zodResolver(createEventSchema)
  });

  function onSubmit(values: EventFormOutput) {
    startTransition(async () => {
      const actionResult = await createEventAction(values);
      setResult(actionResult);

      if (actionResult.status === "success") {
        reset({
          organizationName: "Veyro Operations",
          status: "active",
          timezone: "Europe/Madrid"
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
          {t("events.create")}
        </h2>
        <p className="mt-1 text-sm text-muted">
          {t("events.createDescription")}
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Input label={t("events.name")} required {...register("name")} />
        <Input
          label={t("events.organization")}
          {...register("organizationName")}
        />
        <Input
          label={t("events.slug")}
          placeholder="final-four-2026"
          {...register("slug")}
        />
        <Input
          label={t("events.timezone")}
          required
          {...register("timezone")}
        />
        <Input
          label={t("events.start")}
          type="datetime-local"
          {...register("startsAt")}
        />
        <Input
          label={t("events.end")}
          type="datetime-local"
          {...register("endsAt")}
        />
        <SelectField label={t("operations.status")} {...register("status")}>
          <option value="active">{statusLabel(t, "active")}</option>
          <option value="draft">{statusLabel(t, "draft")}</option>
          <option value="completed">{statusLabel(t, "completed")}</option>
          <option value="archived">{statusLabel(t, "archived")}</option>
        </SelectField>
      </div>

      <ActionMessage result={result} />

      <div>
        <Button disabled={isPending} type="submit">
          <CalendarPlus className="h-4 w-4" aria-hidden="true" />
          {isPending ? t("events.creating") : t("events.create")}
        </Button>
      </div>
    </form>
  );
}
