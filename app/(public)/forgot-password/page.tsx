import Link from "next/link";

import { Wordmark } from "@/components/brand/wordmark";
import { getServerDictionary } from "@/i18n/server";
import { translate } from "@/i18n/dictionaries";

import { ResetPasswordForm } from "../reset-password/reset-password-form";

export const metadata = {
  robots: {
    follow: false,
    index: false
  }
};

export default async function ForgotPasswordPage() {
  const { dictionary } = await getServerDictionary();
  const t = (key: string) => translate(dictionary, key);

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <section className="glass-surface-strong w-full max-w-md rounded-glass p-6">
        <div className="mb-6">
          <Wordmark markClassName="h-8 w-8" />
          <h1 className="mt-2 text-2xl font-semibold text-ink">
            {t("auth.resetTitle")}
          </h1>
          <p className="mt-2 text-sm leading-6 text-muted">
            {t("auth.resetDescription")}
          </p>
        </div>
        <ResetPasswordForm />
        <div className="mt-5 text-sm text-muted">
          <Link className="font-medium text-action" href="/login">
            {t("auth.backToLogin")}
          </Link>
        </div>
      </section>
    </main>
  );
}
