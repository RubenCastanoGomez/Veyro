import Link from "next/link";

import { Wordmark } from "@/components/brand/wordmark";
import { GlassCard } from "@/components/ui/glass-card";
import { getServerDictionary } from "@/i18n/server";
import { translate } from "@/i18n/dictionaries";

export default async function PrivacyPage() {
  const { dictionary } = await getServerDictionary();
  const t = (key: string) => translate(dictionary, key);

  return (
    <main className="mx-auto grid min-h-screen w-full max-w-3xl content-center gap-6 px-4 py-10">
      <Wordmark />
      <GlassCard intensity="strong">
        <h1 className="text-3xl font-semibold text-ink">
          {t("legal.privacyTitle")}
        </h1>
        <p className="mt-4 text-sm leading-6 text-muted">
          {t("legal.privacyBody")}
        </p>
        <Link className="mt-6 inline-flex font-medium text-action" href="/">
          {t("legal.backHome")}
        </Link>
      </GlassCard>
    </main>
  );
}
