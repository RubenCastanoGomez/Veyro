import Link from "next/link";
import { redirect } from "next/navigation";

import { Wordmark } from "@/components/brand/wordmark";
import { getCurrentProfile } from "@/features/auth/guards";
import { LanguageSwitcher } from "@/i18n/client";
import { getServerDictionary } from "@/i18n/server";
import { translate } from "@/i18n/dictionaries";

import { LoginForm } from "./login-form";

export const dynamic = "force-dynamic";

type LoginPageProps = {
  searchParams: Promise<{
    error?: string;
    next?: string;
    status?: string;
  }>;
};

const authErrorMessageKeys: Record<string, string> = {
  code_exchange_failed: "auth.callbackFailed",
  invalid_redirect: "auth.callbackFailed",
  missing_code_or_token_hash: "auth.callbackFailed",
  missing_session: "auth.sessionMissing",
  otp_verification_failed: "auth.linkExpired",
  provider_error: "auth.callbackFailed"
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const { dictionary } = await getServerDictionary();
  const params = await searchParams;
  const profile = await getCurrentProfile();
  const t = (key: string) => translate(dictionary, key);

  if (profile) {
    redirect("/select-event");
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <section className="glass-surface-strong w-full max-w-md rounded-glass p-6">
        <div className="mb-6 flex items-start justify-between gap-3">
          <div>
            <Wordmark markClassName="h-8 w-8" />
            <h1 className="mt-2 text-2xl font-semibold text-ink">
              {t("auth.loginTitle")}
            </h1>
            <p className="mt-2 text-sm leading-6 text-muted">
              {t("auth.loginDescription")}
            </p>
          </div>
          <LanguageSwitcher compact />
        </div>
        {params.error ? (
          <p className="mb-4 rounded-2xl border border-danger/35 bg-danger/10 p-3 text-sm font-medium text-danger">
            {t(authErrorMessageKeys[params.error] ?? "auth.callbackFailed")}
          </p>
        ) : null}
        {params.status === "password_updated" ? (
          <p className="mb-4 rounded-2xl border border-action/35 bg-action/10 p-3 text-sm font-medium text-action">
            {t("auth.passwordUpdatedLogin")}
          </p>
        ) : null}
        <LoginForm next={params.next ?? ""} />
        <div className="mt-5 flex flex-wrap gap-3 text-sm text-muted">
          <Link className="font-medium text-action" href="/forgot-password">
            {t("auth.forgotPassword")}
          </Link>
          <Link
            className="font-medium text-action"
            href={
              params.next
                ? `/register?next=${encodeURIComponent(params.next)}`
                : "/register"
            }
          >
            {t("auth.createAccount")}
          </Link>
        </div>
      </section>
    </main>
  );
}
