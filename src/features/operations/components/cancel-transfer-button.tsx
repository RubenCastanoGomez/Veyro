"use client";

import { XCircle } from "lucide-react";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { cancelTransferAction } from "@/features/operations/actions";
import type { ActionResult } from "@/features/operations/types";
import { useT } from "@/i18n/client";

import { ActionMessage } from "./action-message";

type CancelTransferButtonProps = {
  disabled?: boolean;
  transferId: string;
};

export function CancelTransferButton({
  disabled,
  transferId
}: CancelTransferButtonProps) {
  const t = useT();
  const [result, setResult] = useState<ActionResult | null>(null);
  const [isPending, startTransition] = useTransition();

  function onCancel() {
    startTransition(async () => {
      const actionResult = await cancelTransferAction({ transferId });
      setResult(actionResult);
    });
  }

  return (
    <div className="grid gap-2">
      <Button
        disabled={disabled || isPending}
        type="button"
        variant="danger"
        onClick={onCancel}
      >
        <XCircle className="h-4 w-4" aria-hidden="true" />
        {isPending ? t("transfer.cancelling") : t("transfer.cancel")}
      </Button>
      <ActionMessage result={result} />
    </div>
  );
}
