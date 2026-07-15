"use client";

import { Wand2 } from "lucide-react";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { autoAssignTransferAction } from "@/features/operations/actions";
import type { ActionResult, TransferRow } from "@/features/operations/types";
import { useT } from "@/i18n/client";

import { ActionMessage } from "./action-message";

type AutoAssignTransferButtonProps = {
  transfer: TransferRow;
};

export function AutoAssignTransferButton({
  transfer
}: AutoAssignTransferButtonProps) {
  const t = useT();
  const [result, setResult] = useState<ActionResult | null>(null);
  const [isPending, startTransition] = useTransition();
  const canAutoAssign = ["requested", "assigning", "needs_attention"].includes(
    transfer.status
  );

  function onClick() {
    startTransition(async () => {
      const actionResult = await autoAssignTransferAction({
        eventId: transfer.event_id,
        transferId: transfer.id
      });
      setResult(actionResult);
    });
  }

  return (
    <div className="grid gap-2">
      <Button
        disabled={!canAutoAssign || isPending}
        type="button"
        variant="secondary"
        onClick={onClick}
      >
        <Wand2 className="h-4 w-4" aria-hidden="true" />
        {isPending ? t("assignment.searching") : t("assignment.runAutomatic")}
      </Button>
      <ActionMessage result={result} />
    </div>
  );
}
