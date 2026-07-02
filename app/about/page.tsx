import type { Metadata } from "next";
import { Compass, UsersRound } from "lucide-react";

import { GlassCard } from "@/components/ui/glass-card";
import { StatusPill } from "@/components/ui/status-pill";
import { PublicLayout } from "@/features/public-site/public-layout";
import { getServerDictionary } from "@/i18n/server";
import { translate } from "@/i18n/dictionaries";

export const metadata: Metadata = {
  alternates: {
    canonical: "/about"
  },
  description:
    "What Veyro is, who it is designed for and how it improves event mobility coordination.",
  title: "About"
};

export default async function AboutPage() {
  const { dictionary } = await getServerDictionary();
  const t = (key: string) => translate(dictionary, key);

  return (
    <PublicLayout>
      <section className="mx-auto grid w-full max-w-7xl gap-8 px-4 py-16 sm:px-6 lg:px-8">
        <div className="max-w-3xl">
          <StatusPill tone="info">{t("public.aboutBadge")}</StatusPill>
          <h1 className="mt-4 text-5xl font-semibold text-ink">
            {t("public.aboutTitle")}
          </h1>
          <p className="mt-5 text-base leading-7 text-muted">
            {t("public.aboutBody")}
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <GlassCard>
            <Compass className="h-6 w-6 text-action" aria-hidden="true" />
            <h2 className="mt-4 text-2xl font-semibold text-ink">
              {t("public.aboutProblemTitle")}
            </h2>
            <p className="mt-3 text-sm leading-6 text-muted">
              {t("public.aboutProblemBody")}
            </p>
          </GlassCard>
          <GlassCard intensity="strong">
            <UsersRound className="h-6 w-6 text-action" aria-hidden="true" />
            <h2 className="mt-4 text-2xl font-semibold text-ink">
              {t("public.aboutAudienceTitle")}
            </h2>
            <p className="mt-3 text-sm leading-6 text-muted">
              {t("public.aboutAudienceBody")}
            </p>
          </GlassCard>
        </div>
      </section>
    </PublicLayout>
  );
}
