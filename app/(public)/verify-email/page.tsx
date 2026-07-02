import Link from "next/link";

import { Wordmark } from "@/components/brand/wordmark";
import { LanguageSwitcher } from "@/i18n/client";
import { translate } from "@/i18n/dictionaries";
import { getServerDictionary } from "@/i18n/server";

export const metadata = {
  robots: {
    follow: false,
    index: false
  }
};

type VerifyEmailPageProps = {
  searchParams: Promise<{
    next?: string;
  }>;
};

export default async function VerifyEmailPage({
  searchParams
}: VerifyEmailPageProps) {
  const [{ dictionary }, params] = await Promise.all([
    getServerDictionary(),
    searchParams
  ]);
  const t = (key: string) => translate(dictionary, key);
  const loginHref = params.next
    ? `/login?next=${encodeURIComponent(params.next)}`
    : "/login";

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <section className="glass-surface-strong w-full max-w-md rounded-glass p-6">
        <div className="mb-6 flex items-start justify-between gap-3">
          <div>
            <Wordmark markClassName="h-8 w-8" />
            <h1 className="mt-2 text-2xl font-semibold text-ink">
              {t("auth.verifyEmailTitle")}
            </h1>
            <p className="mt-2 text-sm leading-6 text-muted">
              {t("auth.verifyEmailDescription")}
            </p>
          </div>
          <LanguageSwitcher compact />
        </div>
        <Link
          className="focus-ring inline-flex h-11 w-full items-center justify-center rounded-2xl border border-action/70 bg-action px-4 text-sm font-semibold text-white shadow-soft"
          href={loginHref}
        >
          {t("auth.backToLogin")}
        </Link>
      </section>
    </main>
  );
}
