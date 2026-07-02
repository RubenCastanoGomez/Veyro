import Link from "next/link";

import { translate } from "@/i18n/dictionaries";
import { getServerDictionary } from "@/i18n/server";

export default async function ErrorPage() {
  const { dictionary } = await getServerDictionary();
  const t = (key: string) => translate(dictionary, key);

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <section className="w-full max-w-lg rounded-panel border border-line bg-panel/86 p-6 shadow-soft">
        <p className="text-sm font-semibold uppercase text-warning">
          {t("common.error")}
        </p>
        <h1 className="mt-2 text-2xl font-semibold text-ink">
          {t("system.operationFailed")}
        </h1>
        <p className="mt-3 text-sm leading-6 text-muted">
          {t("system.retrySupabase")}
        </p>
        <Link
          className="mt-6 inline-flex h-11 items-center rounded-panel border border-line bg-panel/86 px-4 text-sm font-medium text-ink shadow-soft"
          href="/"
        >
          {t("system.goHome")}
        </Link>
      </section>
    </main>
  );
}
