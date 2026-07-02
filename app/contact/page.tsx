import type { Metadata } from "next";
import Link from "next/link";

import { GlassCard } from "@/components/ui/glass-card";
import { StatusPill } from "@/components/ui/status-pill";
import { ContactForm } from "@/features/public-site/contact-form";
import { PublicLayout } from "@/features/public-site/public-layout";
import { getServerDictionary } from "@/i18n/server";
import { translate } from "@/i18n/dictionaries";

export const metadata: Metadata = {
  alternates: {
    canonical: "/contact"
  },
  description:
    "Request a Veyro demo for complex event mobility and transfer operations.",
  title: "Contact"
};

export default async function ContactPage() {
  const { dictionary } = await getServerDictionary();
  const t = (key: string) => translate(dictionary, key);

  return (
    <PublicLayout>
      <section className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <GlassCard className="text-center" intensity="strong">
          <div className="mx-auto max-w-3xl">
            <StatusPill tone="info">{t("public.contactBadge")}</StatusPill>
            <h1 className="mt-4 text-5xl font-semibold text-ink">
              {t("public.contactTitle")}
            </h1>
            <p className="mt-4 text-sm leading-6 text-muted">
              {t("public.contactBody")}
            </p>
          </div>
          <ContactForm />
          <div className="mt-6">
            <Link className="text-sm font-semibold text-action" href="/login">
              {t("common.accessPlatform")}
            </Link>
          </div>
        </GlassCard>
      </section>
    </PublicLayout>
  );
}
