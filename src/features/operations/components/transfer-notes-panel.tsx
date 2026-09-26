"use client";

import { MessageSquareText, Pencil, Save, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { updateTransferNotesAction } from "@/features/operations/actions";
import { TRANSFER_NOTES_MAX_LENGTH } from "@/features/operations/transfer-notes";
import type { ActionResult } from "@/features/operations/types";
import { useT } from "@/i18n/client";

import { ActionMessage } from "./action-message";

type TransferNotesPanelProps = {
  canEdit: boolean;
  initialNotes: string | null;
  transferId: string;
};

export function TransferNotesPanel({
  canEdit,
  initialNotes,
  transferId
}: TransferNotesPanelProps) {
  const t = useT();
  const router = useRouter();
  const [savedNotes, setSavedNotes] = useState(initialNotes ?? "");
  const [draft, setDraft] = useState(initialNotes ?? "");
  const [isEditing, setIsEditing] = useState(false);
  const [result, setResult] = useState<ActionResult | null>(null);
  const [isPending, startTransition] = useTransition();

  function cancelEditing() {
    setDraft(savedNotes);
    setResult(null);
    setIsEditing(false);
  }

  function saveNotes() {
    startTransition(async () => {
      const actionResult = await updateTransferNotesAction({
        notes: draft,
        transferId
      });
      setResult(actionResult);

      if (actionResult.status === "success") {
        const normalizedNotes = draft.trim();
        setSavedNotes(normalizedNotes);
        setDraft(normalizedNotes);
        setIsEditing(false);
        router.refresh();
      }
    });
  }

  return (
    <section className="grid gap-4 material-elevated rounded-panel p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-action/12 text-action">
            <MessageSquareText className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h3 className="text-base font-semibold text-ink">
              {t("transfer.notesAndInstructions")}
            </h3>
            <p className="mt-1 text-sm leading-6 text-muted">
              {t("transfer.notesDescription")}
            </p>
          </div>
        </div>
        {canEdit && !isEditing ? (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setIsEditing(true)}
          >
            <Pencil className="h-4 w-4" aria-hidden="true" />
            {t("transfer.editNote")}
          </Button>
        ) : null}
      </div>

      {isEditing ? (
        <div className="grid gap-3">
          <Textarea
            disabled={isPending}
            label={t("transfer.additionalNotes")}
            maxLength={TRANSFER_NOTES_MAX_LENGTH}
            placeholder={t("transfer.notesPlaceholder")}
            value={draft}
            onChange={(event) => {
              setDraft(event.target.value);
              setResult(null);
            }}
          />
          <p className="text-xs leading-5 text-muted">
            {t("common.sensitiveInfoHint")}
          </p>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-muted">
              {t("transfer.noteCharacterCount", {
                count: draft.length,
                max: TRANSFER_NOTES_MAX_LENGTH
              })}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                disabled={isPending}
                size="sm"
                variant="ghost"
                onClick={cancelEditing}
              >
                <X className="h-4 w-4" aria-hidden="true" />
                {t("common.cancel")}
              </Button>
              <Button disabled={isPending} size="sm" onClick={saveNotes}>
                <Save className="h-4 w-4" aria-hidden="true" />
                {isPending ? t("transfer.savingNote") : t("transfer.saveNote")}
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <p className="whitespace-pre-wrap break-words text-sm leading-6 text-ink">
          {savedNotes || t("transfer.noAdditionalNotes")}
        </p>
      )}

      <ActionMessage result={result} />
    </section>
  );
}
