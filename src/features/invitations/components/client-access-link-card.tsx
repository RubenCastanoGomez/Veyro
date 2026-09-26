"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";

import { Button } from "@/components/ui/button";
import { regenerateClientAccessLinkAction } from "@/features/invitations/actions";
import type { ActionResult } from "@/features/operations/types";
import { useT } from "@/i18n/client";

function SubmitButton() {
  const { pending } = useFormStatus();
  const t = useT();

  return (
    <Button disabled={pending} type="submit">
      {pending ? t("common.saving") : t("invitations.regenerateClientLink")}
    </Button>
  );
}

export function ClientAccessLinkCard({
  eventId,
  maxUses,
  ttlDays
}: {
  eventId: string;
  maxUses: number;
  ttlDays: number;
}) {
  const t = useT();
  const initialState: ActionResult = {
    message: "",
    status: "success"
  };
  const [state, formAction] = useActionState(
    regenerateClientAccessLinkAction,
    initialState
  );

  return (
    <form
      action={formAction}
      className="grid gap-3 rounded-3xl border border-line/70 bg-panel/70 p-4 shadow-soft"
    >
      <input name="eventId" type="hidden" value={eventId} />
      <div>
        <h3 className="font-semibold text-ink">
          {t("invitations.clientAccessLink")}
        </h3>
        <p className="mt-1 text-sm leading-6 text-muted">
          {t("invitations.clientAccessLinkBody")}
        </p>
        <p className="mt-1 text-xs leading-5 text-muted">
          {t("invitations.clientAccessLinkLimits", { maxUses, ttlDays })}
        </p>
      </div>
      <label className="grid gap-1 text-sm font-semibold text-ink">
        {t("invitations.clientEmail")}
        <input
          className="rounded-2xl border border-line/70 bg-surface/80 px-3 py-2 text-sm text-ink outline-none transition focus:border-action focus:ring-2 focus:ring-action/25"
          name="clientEmail"
          placeholder={t("invitations.clientEmailPlaceholder")}
          type="email"
        />
      </label>
      {state.message ? (
        <div
          className={
            state.status === "error"
              ? "grid gap-1 text-sm font-medium text-danger"
              : "grid gap-1 text-sm font-medium text-action"
          }
        >
          <p>{state.message}</p>
          {state.detail ? (
            <p className="break-all text-xs font-medium text-muted">
              {state.detail}
            </p>
          ) : null}
        </div>
      ) : null}
      <SubmitButton />
    </form>
  );
}
