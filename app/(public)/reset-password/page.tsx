import Link from "next/link";

import { Wordmark } from "@/components/brand/wordmark";
import { getServerDictionary } from "@/i18n/server";
import { translate } from "@/i18n/dictionaries";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { NewPasswordForm } from "./new-password-form";

export const dynamic = "force-dynamic";
export const metadata = {
  robots: {
    follow: false,
    index: false
  }
};

export default async function ResetPasswordPage() {
  const [{ dictionary }, supabase] = await Promise.all([
    getServerDictionary(),
    createSupabaseServerClient()
  ]);
  const {
    data: { user }
  } = await supabase.auth.getUser();
  const t = (key: string) => translate(dictionary, key);

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <section className="glass-surface-strong w-full max-w-md rounded-glass p-6">
        <div className="mb-6">
          <Wordmark markClassName="h-8 w-8" />
          <h1 className="mt-2 text-2xl font-semibold text-ink">
            {t("auth.newPasswordTitle")}
          </h1>
          <p className="mt-2 text-sm leading-6 text-muted">
            {t("auth.newPasswordDescription")}
          </p>
        </div>
        {user ? (
          <NewPasswordForm />
        ) : (
          <div className="rounded-2xl border border-danger/35 bg-danger/10 p-4 text-sm leading-6 text-danger">
            <p className="font-medium">{t("auth.sessionMissing")}</p>
            <Link
              className="mt-3 inline-block font-semibold"
              href="/forgot-password"
            >
              {t("auth.requestNewResetLink")}
            </Link>
          </div>
        )}
        <div className="mt-5 text-sm text-muted">
          <Link className="font-medium text-action" href="/login">
            {t("auth.backToLogin")}
          </Link>
        </div>
      </section>
    </main>
  );
}
