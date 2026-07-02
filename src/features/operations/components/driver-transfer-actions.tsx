"use client";

import { Check, Flag, MapPin, Navigation, UserCheck } from "lucide-react";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { driverUpdateTransferStatusAction } from "@/features/operations/actions";
import type { ActionResult, TransferRow } from "@/features/operations/types";
import { useT } from "@/i18n/client";
import type { TransferStatus } from "@/types/domain";

import { ActionMessage } from "./action-message";

type DriverTransferActionsProps = {
  transfer: TransferRow;
};

type TransferAction = {
  icon: React.ComponentType<{ className?: string }>;
  labelKey: string;
  nextStatus: TransferStatus;
  variant?: "primary" | "secondary" | "danger" | "ghost";
};

function getNextAction(status: TransferStatus): TransferAction | null {
  if (status === "assigned") {
    return {
      icon: Check,
      labelKey: "driver.confirmAssignment",
      nextStatus: "confirmed"
    };
  }

  if (status === "confirmed") {
    return {
      icon: Navigation,
      labelKey: "driver.startRoute",
      nextStatus: "driver_en_route"
    };
  }

  if (status === "driver_en_route") {
    return {
      icon: MapPin,
      labelKey: "driver.markArrived",
      nextStatus: "driver_arrived"
    };
  }

  if (status === "driver_arrived") {
    return {
      icon: UserCheck,
      labelKey: "driver.passengerOnboard",
      nextStatus: "passenger_on_board"
    };
  }

  if (status === "passenger_on_board" || status === "in_progress") {
    return {
      icon: Flag,
      labelKey: "driver.completeTransfer",
      nextStatus: "completed",
      variant: "secondary"
    };
  }

  return null;
}

export function DriverTransferActions({
  transfer
}: DriverTransferActionsProps) {
  const t = useT();
  const [result, setResult] = useState<ActionResult | null>(null);
  const [isPending, startTransition] = useTransition();
  const nextAction = getNextAction(transfer.status);

  function onClick() {
    if (!nextAction) {
      return;
    }

    startTransition(async () => {
      const actionResult = await driverUpdateTransferStatusAction({
        nextStatus: nextAction.nextStatus,
        transferId: transfer.id
      });
      setResult(actionResult);
    });
  }

  if (!nextAction) {
    return (
      <p className="rounded-panel border border-line bg-surface px-3 py-2 text-sm text-muted">
        {t("driver.noActionsForStatus")}
      </p>
    );
  }

  const Icon = nextAction.icon;

  return (
    <div className="grid gap-3">
      <Button
        disabled={isPending}
        size="lg"
        type="button"
        variant={nextAction.variant ?? "primary"}
        onClick={onClick}
      >
        <Icon className="h-5 w-5" aria-hidden="true" />
        {isPending ? t("common.updating") : t(nextAction.labelKey)}
      </Button>
      <ActionMessage result={result} />
    </div>
  );
}
