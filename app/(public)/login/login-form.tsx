"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";

import { initialAuthActionState } from "@/features/auth/action-state";
import { signInAction } from "@/features/auth/actions";
import { useT } from "@/i18n/client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

function SubmitButton() {
  const { pending } = useFormStatus();
  const t = useT();

  return (
    <Button className="w-full" disabled={pending} size="lg" type="submit">
      {pending ? t("auth.signingIn") : t("auth.submit")}
    </Button>
  );
}

type LoginFormProps = {
  next?: string;
};

export function LoginForm({ next = "" }: LoginFormProps) {
  const t = useT();
  const [state, formAction] = useActionState(
    signInAction,
    initialAuthActionState
  );

  return (
    <form action={formAction} className="grid gap-4">
      <input name="next" type="hidden" value={next} />
      <Input
        autoComplete="email"
        label={t("common.email")}
        name="email"
        placeholder={t("auth.emailPlaceholder")}
        required
        type="email"
      />
      <Input
        autoComplete="current-password"
        label={t("auth.password")}
        name="password"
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
