"use client";

import Link from "next/link";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { initialAuthActionState } from "@/features/auth/action-state";
import { registerAction } from "@/features/auth/actions";
import { useI18n, useT } from "@/i18n/client";

function SubmitButton() {
  const { pending } = useFormStatus();
  const t = useT();

  return (
    <Button className="w-full" disabled={pending} size="lg" type="submit">
      {pending ? t("auth.creatingAccount") : t("auth.createAccount")}
    </Button>
  );
}

type RegisterFormProps = {
  invitationToken?: string;
  joinToken?: string;
};

export function RegisterForm({
  invitationToken = "",
  joinToken = ""
}: RegisterFormProps) {
  const { locale } = useI18n();
  const t = useT();
  const [state, formAction] = useActionState(
    registerAction,
    initialAuthActionState
  );

  return (
    <form action={formAction} className="grid gap-4">
      <input name="invitationToken" type="hidden" value={invitationToken} />
      <input name="joinToken" type="hidden" value={joinToken} />
      <input name="locale" type="hidden" value={locale} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          autoComplete="given-name"
          label={t("auth.firstName")}
          name="firstName"
          required
        />
        <Input
          autoComplete="family-name"
          label={t("auth.lastName")}
          name="lastName"
          required
        />
      </div>
      <Input
        autoComplete="email"
        label={t("common.email")}
        name="email"
        required
        type="email"
      />
      <Input
        autoComplete="new-password"
        label={t("auth.password")}
        name="password"
        required
        type="password"
      />
      <p className="-mt-2 text-xs leading-5 text-muted">
        {t("auth.passwordRequirements")}
      </p>
      <Input
        autoComplete="new-password"
        label={t("auth.confirmPassword")}
        name="passwordConfirmation"
        required
        type="password"
      />
      <label className="flex gap-3 text-sm text-muted">
        <input
          className="mt-1 h-4 w-4"
          name="acceptedTerms"
          required
          type="checkbox"
        />
        <span>
          {t("auth.acceptTerms")}{" "}
          <Link className="font-semibold text-action" href="/terms">
            {t("common.terms")}
          </Link>
        </span>
      </label>
      <p className="text-sm leading-6 text-muted">
        {t("auth.privacyAcknowledgement")}{" "}
        <Link className="font-semibold text-action" href="/privacy">
          {t("common.privacy")}
        </Link>
        . {t("auth.reviewOtherLegal")}{" "}
        <Link className="font-semibold text-action" href="/cookies">
          {t("legal.cookiesTitle")}
        </Link>{" "}
        {t("common.and")}{" "}
        <Link className="font-semibold text-action" href="/legal">
          {t("legal.legalTitle")}
        </Link>
        .
      </p>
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
