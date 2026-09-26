"use client";

import { Ban } from "lucide-react";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { SelectField } from "@/components/ui/select-field";
import { Textarea } from "@/components/ui/textarea";
import { useT } from "@/i18n/client";

import { rejectTransferAction } from "../transfer-rejection";
import {
  transferRejectionReasons,
  type TransferRejectionReason
} from "../transfer-rejection-shared";
import type { ActionResult } from "../types";
import { ActionMessage } from "./action-message";

type RejectTransferButtonProps = {
  attentionReason: string | null;
  destinationName: string;
  originName: string;
  passengerReference: string;
  pickupLabel: string;
  transferId: string;
};

export function RejectTransferButton({
  attentionReason,
  destinationName,
  originName,
  passengerReference,
  pickupLabel,
  transferId
}: RejectTransferButtonProps) {
  const t = useT();
  const [isOpen, setIsOpen] = useState(false);
  const [note, setNote] = useState("");
  const [reason, setReason] = useState<TransferRejectionReason | "">("");
  const [result, setResult] = useState<ActionResult | null>(null);
  const [isPending, startTransition] = useTransition();

  function closeModal() {
    if (!isPending) {
      setIsOpen(false);
    }
  }

  function confirmRejection() {
    if (!reason || note.trim().length < 3) {
      setResult({
        message: t("validation.rejectionNoteRequired"),
        status: "error"
      });
      return;
    }

    startTransition(async () => {
      const actionResult = await rejectTransferAction({
        note,
        reason,
        transferId
      });
      setResult(actionResult);

      if (actionResult.status === "success") {
        setIsOpen(false);
      }
    });
  }

  return (
    <div className="grid gap-2">
      <Button variant="destructive" onClick={() => setIsOpen(true)}>
        <Ban className="h-4 w-4" aria-hidden="true" />
        {t("transfer.reject")}
      </Button>
      <ActionMessage result={result} />
      <Modal
        isOpen={isOpen}
        title={t("transfer.rejectThisTransfer")}
        onClose={closeModal}
      >
        <div className="grid gap-4">
          <div className="rounded-panel border border-line bg-surface p-3 text-sm">
            <p className="font-semibold text-ink">{passengerReference}</p>
            <p className="mt-1 text-muted">
              {originName} → {destinationName}
            </p>
            <p className="mt-1 text-muted">{pickupLabel}</p>
            {attentionReason ? (
              <p className="mt-2 text-xs font-medium text-warning">
                {t("transfer.currentAttentionReason")}: {attentionReason}
              </p>
            ) : null}
          </div>
          <SelectField
            label={t("transfer.rejectionReason")}
            name="rejectionReason"
            value={reason}
            onChange={(event) => {
              setReason(event.target.value as TransferRejectionReason);
              setResult(null);
            }}
          >
            <option disabled value="">
              {t("transfer.selectRejectionReason")}
            </option>
            {transferRejectionReasons.map((option) => (
              <option key={option} value={option}>
                {t(`transfer.rejectionReasons.${option}`)}
              </option>
            ))}
          </SelectField>
          <Textarea
            label={t("transfer.rejectionNote")}
            maxLength={1000}
            name="rejectionNote"
            placeholder={t("transfer.rejectionNotePlaceholder")}
            required
            value={note}
            onChange={(event) => {
              setNote(event.target.value);
              setResult(null);
            }}
          />
          <p className="text-xs leading-5 text-muted">
            {t("transfer.rejectionSharedWithClient")}
          </p>
          <p className="text-xs leading-5 text-muted">
            {t("common.sensitiveInfoHint")}
          </p>
          {result?.status === "error" ? (
            <ActionMessage result={result} />
          ) : null}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              disabled={isPending}
              variant="secondary"
              onClick={closeModal}
            >
              {t("common.cancel")}
            </Button>
            <Button
              disabled={isPending || !reason || note.trim().length < 3}
              variant="danger"
              onClick={confirmRejection}
            >
              <Ban className="h-4 w-4" aria-hidden="true" />
              {isPending
                ? t("transfer.rejecting")
                : t("transfer.confirmRejection")}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
