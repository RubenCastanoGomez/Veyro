import type { Metadata } from "next";
import {
  AlertTriangle,
  ArrowRight,
  CarFront,
  CheckCircle2,
  Radio,
  Route,
  Sparkles,
  Users
} from "lucide-react";
import Link from "next/link";

import { GlassCard } from "@/components/ui/glass-card";
import { StatusPill } from "@/components/ui/status-pill";
import { productTagline } from "@/config/branding";
import { PlatformPreview } from "@/features/public-site/platform-preview";
import { PublicLayout } from "@/features/public-site/public-layout";
import { getServerDictionary } from "@/i18n/server";
import { translate } from "@/i18n/dictionaries";

export const metadata: Metadata = {
  alternates: {
    canonical: "/"
  },
  description:
    "Veyro automates transfers, driver assignments, vehicle coordination and real-time operations for complex events.",
  openGraph: {
    description:
      "Built for complex event mobility. Designed for high-pressure transport operations.",
    title: "Veyro"
  },
  title: "Event mobility, intelligently coordinated"
};

const sectors = [
  "Tennis",
  "Golf",
  "Motorsport",
  "Football",
  "Automotive events",
  "Festivals",
  "Conferences",
  "Corporate hospitality"
];

const profiles = [
  {
    icon: Users,
    itemKeys: [
      "public.clientItem1",
      "public.clientItem2",
      "public.clientItem3"
    ],
    titleKey: "public.clientTitle"
  },
  {
    icon: CarFront,
    itemKeys: [
      "public.driverItem1",
      "public.driverItem2",
      "public.driverItem3"
    ],
    titleKey: "public.driverTitle"
  },
  {
    icon: Radio,
    itemKeys: [
      "public.coordinatorItem1",
      "public.coordinatorItem2",
      "public.coordinatorItem3"
    ],
    titleKey: "public.coordinatorTitle"
  }
];

export default async function LandingPage() {
  const { dictionary } = await getServerDictionary();
  const t = (key: string, params?: Record<string, string | number>) =>
    translate(dictionary, key, params);

  return (
    <PublicLayout>
      <section className="brand-hero grid min-h-[78vh] w-full content-center gap-10 px-4 pb-12 pt-8 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
          <div className="mx-auto w-full max-w-xl lg:ml-auto">
            <span className="inline-flex h-7 items-center rounded-full border border-brand-foreground/24 bg-brand-foreground/8 px-3 text-xs font-semibold text-brand-foreground/82">
              {t("public.heroBadge")}
            </span>
            <h1 className="mt-5 text-5xl font-semibold tracking-normal text-brand-foreground sm:text-7xl">
              {t("public.heroTitle")}
            </h1>
            <p className="mt-3 text-sm font-semibold text-brand-foreground/76 uppercase">
              {productTagline}
            </p>
            <p className="mt-6 text-2xl font-semibold text-brand-foreground sm:text-3xl">
              {t("public.heroSubtitle")}
            </p>
            <p className="mt-5 max-w-xl text-base leading-7 text-brand-foreground/72">
              {t("public.heroBody")}
            </p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <Link
                className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-brand-foreground bg-brand-foreground px-5 text-sm font-semibold shadow-soft"
                href="/contact"
                style={{ color: "rgb(var(--color-brand))" }}
              >
                {t("common.requestDemo")}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                className="inline-flex h-12 items-center justify-center rounded-xl border border-brand-foreground/28 bg-brand-foreground/8 px-5 text-sm font-semibold text-brand-foreground"
                href="/login"
              >
                {t("common.accessPlatform")}
              </Link>
            </div>
          </div>
          <div className="mx-auto w-full max-w-3xl lg:mr-auto">
            <PlatformPreview />
          </div>
        </div>
      </section>

      <section className="mx-auto grid w-full max-w-7xl gap-6 px-4 py-14 sm:px-6 lg:px-8">
        <div className="max-w-3xl">
          <StatusPill tone="info">{t("public.aboutBadge")}</StatusPill>
          <h2 className="mt-4 text-4xl font-semibold tracking-normal text-ink">
            {t("public.introTitle")}
          </h2>
          <p className="mt-4 text-base leading-7 text-muted">
            {t("public.introBody")}
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <GlassCard>
            <AlertTriangle
              className="h-6 w-6 text-warning"
              aria-hidden="true"
            />
            <h2 className="mt-4 text-2xl font-semibold text-ink">
              {t("public.oldWorkflowTitle")}
            </h2>
            <p className="mt-3 text-sm leading-6 text-muted">
              {t("public.oldWorkflowBody")}
            </p>
          </GlassCard>
          <GlassCard intensity="strong">
            <Sparkles className="h-6 w-6 text-action" aria-hidden="true" />
            <h2 className="mt-4 text-2xl font-semibold text-ink">
              {t("public.solutionTitle")}
            </h2>
            <p className="mt-3 text-sm leading-6 text-muted">
              {t("public.solutionBody")}
            </p>
          </GlassCard>
        </div>
      </section>

      <section className="mx-auto w-full max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="mb-6">
          <StatusPill tone="neutral">{t("public.rolesBadge")}</StatusPill>
          <h2 className="mt-4 text-3xl font-semibold text-ink">
            {t("public.rolesTitle")}
          </h2>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {profiles.map((profile) => {
            const Icon = profile.icon;

            return (
              <GlassCard as="article" key={profile.titleKey}>
                <Icon className="h-6 w-6 text-action" aria-hidden="true" />
                <h3 className="mt-4 text-xl font-semibold text-ink">
                  {t(profile.titleKey)}
                </h3>
                <ul className="mt-4 grid gap-3 text-sm text-muted">
                  {profile.itemKeys.map((itemKey) => (
                    <li className="flex gap-2" key={itemKey}>
                      <CheckCircle2
                        className="mt-0.5 h-4 w-4 shrink-0 text-action"
                        aria-hidden="true"
                      />
                      {t(itemKey)}
                    </li>
                  ))}
                </ul>
              </GlassCard>
            );
          })}
        </div>
      </section>

      <section className="mx-auto grid w-full max-w-7xl gap-6 px-4 py-14 sm:px-6 lg:grid-cols-2 lg:px-8">
        <GlassCard intensity="strong">
          <Route className="h-6 w-6 text-action" aria-hidden="true" />
          <h2 className="mt-4 text-3xl font-semibold text-ink">
            {t("public.chainTitle")}
          </h2>
          <p className="mt-3 text-sm leading-6 text-muted">
            {t("public.chainBody")}
          </p>
        </GlassCard>
        <div className="grid content-center gap-3">
          <div className="rounded-2xl border border-line/70 bg-panel/76 p-4 shadow-soft backdrop-blur-xl">
            <p className="text-sm font-semibold text-ink">Transfer 1</p>
            <p className="mt-2 text-muted">Hotel → Airport</p>
          </div>
          <div className="flex justify-center">
            <ArrowRight
              className="h-5 w-5 rotate-90 text-muted"
              aria-hidden="true"
            />
          </div>
          <div className="rounded-2xl border border-line/70 bg-panel/76 p-4 shadow-soft backdrop-blur-xl">
            <p className="text-sm font-semibold text-ink">Transfer 2</p>
            <p className="mt-2 text-muted">Airport → Hotel</p>
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <h2 className="text-3xl font-semibold text-ink">
          {t("public.sectorsTitle")}
        </h2>
        <div className="mt-6 flex flex-wrap gap-2">
          {sectors.map((sector) => (
            <span
              className="rounded-full border border-line/70 bg-panel/70 px-4 py-2 text-sm font-medium text-muted shadow-soft backdrop-blur-xl"
              key={sector}
            >
              {sector}
            </span>
          ))}
        </div>
      </section>

      <section className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <GlassCard className="text-center" intensity="strong">
          <h2 className="text-3xl font-semibold text-ink">
            {t("public.finalTitle")}
          </h2>
          <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
            <Link
              className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl border border-action/80 bg-action px-5 text-sm font-semibold text-action-foreground shadow-glow"
              href="/contact"
            >
              {t("common.requestDemo")}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              className="inline-flex h-12 items-center justify-center rounded-2xl border border-line/70 bg-panel/70 px-5 text-sm font-semibold text-ink shadow-soft backdrop-blur-xl"
              href="/login"
            >
              {t("common.accessPlatform")}
            </Link>
          </div>
        </GlassCard>
      </section>
    </PublicLayout>
  );
}
