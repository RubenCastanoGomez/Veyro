"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import type { ReactNode } from "react";

import {
  resendInvitationAction,
  revokeInvitationStateAction
} from "@/features/invitations/actions";
import { ActionMessage } from "@/features/operations/components/action-message";
import type { ActionResult } from "@/features/operations/types";
import { useT } from "@/i18n/client";

const initialState: ActionResult = {
  message: "",
  status: "success"
};

function SubmitButton({
  children,
  tone
}: {
  children: ReactNode;
  tone: "danger" | "neutral";
}) {
  const { pending } = useFormStatus();

  return (
    <button
      className={
        tone === "danger"
          ? "focus-ring h-10 rounded-2xl border border-danger/35 bg-danger/10 px-3 text-sm font-semibold text-danger disabled:opacity-50"
          : "focus-ring h-10 rounded-2xl border border-action/35 bg-action/10 px-3 text-sm font-semibold text-action disabled:opacity-50"
      }
      disabled={pending}
      type="submit"
    >
      {children}
    </button>
  );
}

export function DriverInvitationActions({
  eventId,
  invitationId
}: {
  eventId: string;
  invitationId: string;
}) {
  const t = useT();
  const [resendState, resendAction] = useActionState(
    resendInvitationAction,
    initialState
  );
  const [revokeState, revokeAction] = useActionState(
    revokeInvitationStateAction,
    initialState
  );
  const activeState =
    resendState.message || resendState.detail
      ? resendState
      : revokeState.message || revokeState.detail
        ? revokeState
        : null;

  return (
    <div className="mt-4 grid gap-3">
      <div className="flex flex-wrap gap-2">
        <form action={resendAction}>
          <input name="eventId" type="hidden" value={eventId} />
          <input name="invitationId" type="hidden" value={invitationId} />
          <SubmitButton tone="neutral">{t("invitations.resend")}</SubmitButton>
        </form>
        <form action={revokeAction}>
          <input name="eventId" type="hidden" value={eventId} />
          <input name="invitationId" type="hidden" value={invitationId} />
          <SubmitButton tone="danger">{t("invitations.revoke")}</SubmitButton>
        </form>
      </div>
      <ActionMessage result={activeState} />
    </div>
  );
}
