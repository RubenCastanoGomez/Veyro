import { ArrowRight, CalendarDays, LogOut, RefreshCw } from "lucide-react";

import { Wordmark } from "@/components/brand/wordmark";
import { GlassCard } from "@/components/ui/glass-card";
import { StatusPill } from "@/components/ui/status-pill";
import { signOutAction } from "@/features/auth/actions";
import { requireAuth } from "@/features/auth/guards";
import { AutoActivateEvent } from "@/features/event-context/components/auto-activate-event";
import { selectActiveEventAction } from "@/features/event-context/actions";
import { getAvailableEventAccessForUser } from "@/features/event-context/server";
import { LanguageSwitcher } from "@/i18n/client";
import { translate } from "@/i18n/dictionaries";
import { statusLabel } from "@/i18n/labels";
import { getServerDictionary } from "@/i18n/server";
import type { AppRole } from "@/types/domain";

type SelectEventPageProps = {
  searchParams: Promise<{
    error?: string;
  }>;
};

function formatEventRange(
  startsAt: string | null,
  endsAt: string | null,
  locale: string
) {
  const formatter = new Intl.DateTimeFormat(locale, {
    day: "2-digit",
    month: "short",
    year: "numeric"
  });

  if (!startsAt && !endsAt) {
    return "--";
  }

  if (!startsAt) {
    return formatter.format(new Date(endsAt ?? ""));
  }

  if (!endsAt) {
    return formatter.format(new Date(startsAt));
  }

  return `${formatter.format(new Date(startsAt))} - ${formatter.format(
    new Date(endsAt)
  )}`;
}

function roleLabel(
  role: AppRole,
  t: (key: string, params?: Record<string, string | number>) => string
) {
  return t(`roles.${role}`);
}

export default async function SelectEventPage({
  searchParams
}: SelectEventPageProps) {
  const [{ dictionary, locale }, profile, params] = await Promise.all([
    getServerDictionary(),
    requireAuth(),
    searchParams
  ]);
  const t = (key: string, values?: Record<string, string | number>) =>
    translate(dictionary, key, values);
  const availableEvents = await getAvailableEventAccessForUser(profile.id);

  if (availableEvents.length === 1) {
    return (
      <AutoActivateEvent
        eventId={availableEvents[0].event.id}
        label={t("eventContext.loadingEvents")}
      />
    );
  }

  return (
    <main className="app-shell-bg min-h-screen px-4 py-6 text-ink sm:px-6 lg:px-8">
      <div className="mx-auto grid min-h-[calc(100vh-3rem)] w-full max-w-5xl content-center gap-6">
        <div className="flex items-center justify-between gap-3">
          <Wordmark />
          <div className="flex items-center gap-2">
            <LanguageSwitcher compact />
            <form action={signOutAction}>
              <button
                className="focus-ring inline-flex h-11 items-center justify-center gap-2 rounded-2xl border border-line/70 bg-panel/78 px-3 text-sm font-semibold text-ink shadow-soft backdrop-blur-xl"
                type="submit"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">{t("common.logout")}</span>
              </button>
            </form>
          </div>
        </div>

        <section className="glass-surface-strong rounded-glass p-5 sm:p-7">
          <StatusPill tone={availableEvents.length > 0 ? "info" : "warning"}>
            {t("eventContext.activeEvents")}
          </StatusPill>
          <h1 className="mt-4 text-4xl font-semibold text-ink">
            {t("eventContext.selectTitle")}
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-muted">
            {availableEvents.length > 0
              ? t("eventContext.selectDescription")
              : t("eventContext.noEventsDescription")}
          </p>
          {params.error === "unavailable" ? (
            <div className="mt-5 rounded-2xl border border-warning/35 bg-warning/10 p-3 text-sm font-medium text-warning">
              {t("eventContext.eventUnavailable")}
            </div>
          ) : null}
        </section>

        {availableEvents.length === 0 ? (
          <GlassCard intensity="strong">
            <h2 className="text-2xl font-semibold text-ink">
              {t("eventContext.noEventsTitle")}
            </h2>
            <p className="mt-3 text-sm leading-6 text-muted">
              {t("eventContext.noEventsBody")}
            </p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <a
                className="focus-ring inline-flex h-11 items-center justify-center gap-2 rounded-2xl border border-line/70 bg-panel/78 px-4 text-sm font-semibold text-ink shadow-soft"
                href="/select-event"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                {t("eventContext.retry")}
              </a>
              <form action={signOutAction}>
                <button
                  className="focus-ring inline-flex h-11 items-center justify-center rounded-2xl border border-line/70 bg-panel/78 px-4 text-sm font-semibold text-ink shadow-soft"
                  type="submit"
                >
                  {t("common.logout")}
                </button>
              </form>
            </div>
          </GlassCard>
        ) : (
          <section
            aria-label={t("eventContext.availableEvents")}
            className="grid gap-4 md:grid-cols-2"
          >
            {availableEvents.map((access) => (
              <form action={selectActiveEventAction} key={access.event.id}>
                <input name="eventId" type="hidden" value={access.event.id} />
                <button
                  className="focus-ring material-elevated interactive-lift group grid h-full w-full gap-4 rounded-glass p-5 text-left"
                  type="submit"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-xl font-semibold text-ink">
                        {access.event.name}
                      </p>
                      <p className="mt-1 text-sm text-muted">
                        {access.organization?.name ??
                          t("eventContext.organizationUnavailable")}
                      </p>
                    </div>
                    <ArrowRight
                      className="h-5 w-5 shrink-0 text-action transition-transform group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </div>

                  <dl className="grid gap-3 text-sm sm:grid-cols-2">
                    <div>
                      <dt className="text-muted">{t("eventContext.role")}</dt>
                      <dd className="mt-1 font-semibold text-ink">
                        {roleLabel(access.role, t)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted">{t("operations.status")}</dt>
                      <dd className="mt-1">
                        <StatusPill tone="ok">
                          {statusLabel(t, access.event.status)}
                        </StatusPill>
                      </dd>
                    </div>
                    <div className="sm:col-span-2">
                      <dt className="flex items-center gap-2 text-muted">
                        <CalendarDays className="h-4 w-4" aria-hidden="true" />
                        {t("eventContext.dates")}
                      </dt>
                      <dd className="mt-1 font-medium text-ink">
                        {formatEventRange(
                          access.event.starts_at,
                          access.event.ends_at,
                          locale
                        )}
                      </dd>
                    </div>
                  </dl>
                  <span className="inline-flex h-10 w-fit items-center rounded-2xl border border-action/35 bg-action/10 px-3 text-sm font-semibold text-action">
                    {t("eventContext.openEvent")}
                  </span>
                </button>
              </form>
            ))}
          </section>
        )}
      </div>
    </main>
  );
}
