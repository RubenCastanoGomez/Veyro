import type { Metadata } from "next";
import { AlertTriangle, MapPinned, Route } from "lucide-react";

import { GlassCard } from "@/components/ui/glass-card";
import { StatusPill } from "@/components/ui/status-pill";
import { PublicLayout } from "@/features/public-site/public-layout";
import { getServerDictionary } from "@/i18n/server";
import { translate } from "@/i18n/dictionaries";

export const metadata: Metadata = {
  alternates: {
    canonical: "/how-it-works"
  },
  description:
    "How Veyro coordinates requests, automatic assignment, driver confirmation, tracking and coordinator supervision.",
  title: "How it works"
};

const stepKeys = [
  "public.stepRequest",
  "public.stepValidate",
  "public.stepAssign",
  "public.stepDriver",
  "public.stepClient",
  "public.stepCoordinator"
];

export default async function HowItWorksPage() {
  const { dictionary } = await getServerDictionary();
  const t = (key: string) => translate(dictionary, key);

  return (
    <PublicLayout>
      <section className="mx-auto grid w-full max-w-7xl gap-10 px-4 py-16 sm:px-6 lg:px-8">
        <div className="max-w-3xl">
          <StatusPill tone="info">{t("public.howBadge")}</StatusPill>
          <h1 className="mt-4 text-5xl font-semibold text-ink">
            {t("public.howTitle")}
          </h1>
          <p className="mt-5 text-base leading-7 text-muted">
            {t("public.howBody")}
          </p>
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          {stepKeys.map((stepKey, index) => (
            <div
              className="rounded-[24px] border border-line/70 bg-panel/70 p-5 shadow-soft backdrop-blur-xl"
              key={stepKey}
            >
              <p className="text-xs font-semibold text-action">0{index + 1}</p>
              <p className="mt-3 text-base font-semibold text-ink">
                {t(stepKey)}
              </p>
            </div>
          ))}
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          <GlassCard>
            <Route className="h-6 w-6 text-action" aria-hidden="true" />
            <h2 className="mt-4 text-xl font-semibold text-ink">
              {t("public.howEngineTitle")}
            </h2>
            <p className="mt-3 text-sm leading-6 text-muted">
              {t("public.howEngineBody")}
            </p>
          </GlassCard>
          <GlassCard>
            <MapPinned className="h-6 w-6 text-action" aria-hidden="true" />
            <h2 className="mt-4 text-xl font-semibold text-ink">
              {t("public.howMapTitle")}
            </h2>
            <p className="mt-3 text-sm leading-6 text-muted">
              {t("public.howMapBody")}
            </p>
          </GlassCard>
          <GlassCard>
            <AlertTriangle
              className="h-6 w-6 text-warning"
              aria-hidden="true"
            />
            <h2 className="mt-4 text-xl font-semibold text-ink">
              {t("public.howIncidentTitle")}
            </h2>
            <p className="mt-3 text-sm leading-6 text-muted">
              {t("public.howIncidentBody")}
            </p>
          </GlassCard>
        </div>
      </section>
    </PublicLayout>
  );
}
