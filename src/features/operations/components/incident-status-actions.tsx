"use client";

import { CheckCircle2, Eye, XCircle } from "lucide-react";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { updateIncidentStatusAction } from "@/features/operations/actions";
import type { ActionResult } from "@/features/operations/types";
import { useT } from "@/i18n/client";
import type { IncidentStatus } from "@/types/domain";

import { ActionMessage } from "./action-message";

type IncidentStatusActionsProps = {
  currentStatus: IncidentStatus;
  eventId: string;
  incidentId: string;
};

const actions: {
  icon: React.ComponentType<{ className?: string }>;
  labelKey: string;
  status: IncidentStatus;
  variant: "primary" | "secondary" | "danger";
}[] = [
  {
    icon: Eye,
    labelKey: "incident.reviewing",
    status: "under_review",
    variant: "secondary"
  },
  {
    icon: CheckCircle2,
    labelKey: "incident.resolve",
    status: "resolved",
    variant: "primary"
  },
  {
    icon: XCircle,
    labelKey: "incident.dismiss",
    status: "dismissed",
    variant: "secondary"
  }
];

export function IncidentStatusActions({
  currentStatus,
  eventId,
  incidentId
}: IncidentStatusActionsProps) {
  const t = useT();
  const [result, setResult] = useState<ActionResult | null>(null);
  const [isPending, startTransition] = useTransition();

  function onChangeStatus(status: IncidentStatus) {
    startTransition(async () => {
      const actionResult = await updateIncidentStatusAction({
        eventId,
        incidentId,
        status
      });
      setResult(actionResult);
    });
  }

  if (currentStatus === "resolved" || currentStatus === "dismissed") {
    return (
      <p className="rounded-panel border border-line bg-surface px-3 py-2 text-sm text-muted">
        {t("incident.closed")}
      </p>
    );
  }

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap gap-2">
        {actions.map((action) => {
          const Icon = action.icon;

          return (
            <Button
              disabled={isPending || currentStatus === action.status}
              key={action.status}
              size="sm"
              type="button"
              variant={action.variant}
              onClick={() => onChangeStatus(action.status)}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              {t(action.labelKey)}
            </Button>
          );
        })}
      </div>
      <ActionMessage result={result} />
    </div>
  );
}
