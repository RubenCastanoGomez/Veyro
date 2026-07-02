"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";

import { initialAuthActionState } from "@/features/auth/action-state";
import { resetPasswordAction } from "@/features/auth/actions";
import { useT } from "@/i18n/client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

function SubmitButton() {
  const { pending } = useFormStatus();
  const t = useT();

  return (
    <Button className="w-full" disabled={pending} size="lg" type="submit">
      {pending ? t("auth.sendingReset") : t("auth.sendResetLink")}
    </Button>
  );
}

export function ResetPasswordForm() {
  const t = useT();
  const [state, formAction] = useActionState(
    resetPasswordAction,
    initialAuthActionState
  );

  return (
    <form action={formAction} className="grid gap-4">
      <Input
        autoComplete="email"
        label={t("common.email")}
        name="email"
        placeholder="name@example.com"
        required
        type="email"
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
