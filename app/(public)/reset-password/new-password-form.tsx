"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { initialAuthActionState } from "@/features/auth/action-state";
import { updatePasswordAction } from "@/features/auth/actions";
import { useT } from "@/i18n/client";

function SubmitButton() {
  const { pending } = useFormStatus();
  const t = useT();

  return (
    <Button className="w-full" disabled={pending} size="lg" type="submit">
      {pending ? t("auth.updatingPassword") : t("auth.updatePassword")}
    </Button>
  );
}

export function NewPasswordForm() {
  const t = useT();
  const [state, formAction] = useActionState(
    updatePasswordAction,
    initialAuthActionState
  );

  return (
    <form action={formAction} className="grid gap-4">
      <Input
        autoComplete="new-password"
        label={t("auth.newPassword")}
        name="password"
        required
        type="password"
      />
      <Input
        autoComplete="new-password"
        label={t("auth.confirmPassword")}
        name="passwordConfirmation"
        required
        type="password"
      />
      {state.message ? (
        <p
          className={
            state.status === "error"
              ? "text-sm font-medium text-danger"
              : "text-sm font-medium text-action"
          }
        >
          {state.message}
        </p>
      ) : null}
      <SubmitButton />
    </form>
  );
}
