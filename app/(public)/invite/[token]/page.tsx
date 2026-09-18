import Link from "next/link";

import { Wordmark } from "@/components/brand/wordmark";
import { StatusPill } from "@/components/ui/status-pill";
import { acceptInvitationAction } from "@/features/invitations/actions";
import { getInvitationDetailsByToken } from "@/features/invitations/server";
import { getCurrentProfile } from "@/features/auth/guards";
import { LanguageSwitcher } from "@/i18n/client";
import { translate } from "@/i18n/dictionaries";
import { getServerDictionary } from "@/i18n/server";
import { maskEmail } from "@/lib/security/tokens";

export const metadata = {
  robots: {
    follow: false,
    index: false
  }
};

type InvitePageProps = {
  params: Promise<{
    token: string;
  }>;
  searchParams: Promise<{
    error?: string;
  }>;
};

function formatDateTime(value: string, locale: string) {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(new Date(value));
}

export default async function InvitePage({
  params,
  searchParams
}: InvitePageProps) {
  const [{ token }, { error }, { dictionary, locale }, profile] =
    await Promise.all([
      params,
      searchParams,
      getServerDictionary(),
      getCurrentProfile()
    ]);
  const t = (key: string, values?: Record<string, string | number>) =>
    translate(dictionary, key, values);
  const details = await getInvitationDetailsByToken(token);
  const next = `/invite/${encodeURIComponent(token)}`;

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <section className="glass-surface-strong w-full max-w-lg rounded-glass p-6">
        <div className="mb-6 flex items-start justify-between gap-3">
          <Wordmark showTagline />
          <LanguageSwitcher compact />
        </div>

        {!details ? (
          <div className="grid gap-3">
            <StatusPill tone="danger">{t("invitations.invalid")}</StatusPill>
            <h1 className="text-2xl font-semibold text-ink">
              {t("invitations.inviteUnavailableTitle")}
            </h1>
            <p className="text-sm leading-6 text-muted">
              {t("invitations.inviteUnavailableBody")}
            </p>
          </div>
        ) : (
          <div className="grid gap-5">
            <StatusPill
              tone={
                details.invitation.status === "pending" ? "info" : "warning"
              }
            >
              {t(`invitations.status.${details.invitation.status}`)}
            </StatusPill>
            <div>
              <h1 className="text-2xl font-semibold text-ink">
                {t("invitations.acceptTitle")}
              </h1>
              <p className="mt-2 text-sm leading-6 text-muted">
                {t("invitations.acceptDescription", {
                  event: details.event.name,
                  organization: details.organization.name,
                  role: t(`roles.${details.invitation.role}`)
                })}
              </p>
            </div>
            <dl className="grid gap-3 rounded-3xl border border-line/70 bg-panel/70 p-4 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-muted">{t("common.email")}</dt>
                <dd className="font-semibold text-ink">
                  {maskEmail(details.invitation.email)}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">{t("invitations.expires")}</dt>
                <dd className="font-semibold text-ink">
                  {formatDateTime(details.invitation.expires_at, locale)}
                </dd>
              </div>
            </dl>
            {error ? (
              <p className="rounded-2xl border border-danger/35 bg-danger/10 p-3 text-sm font-medium text-danger">
                {t(`invitations.errors.${error}`)}
              </p>
            ) : null}
            {profile ? (
              <form action={acceptInvitationAction}>
                <input name="token" type="hidden" value={token} />
                <button
                  className="focus-ring h-11 w-full rounded-2xl border border-action/70 bg-action px-4 text-sm font-semibold text-action-foreground shadow-soft"
                  type="submit"
                >
                  {t("invitations.acceptInvite")}
                </button>
              </form>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                <Link
                  className="focus-ring inline-flex h-11 items-center justify-center rounded-2xl border border-action/70 bg-action px-4 text-sm font-semibold text-action-foreground shadow-soft"
                  href={`/login?next=${encodeURIComponent(next)}`}
                >
                  {t("common.login")}
                </Link>
                <Link
                  className="focus-ring inline-flex h-11 items-center justify-center rounded-2xl border border-line/70 bg-panel/78 px-4 text-sm font-semibold text-ink shadow-soft"
                  href={`/register?invite=${encodeURIComponent(token)}&next=${encodeURIComponent(next)}`}
                >
                  {t("auth.createAccount")}
                </Link>
              </div>
            )}
          </div>
        )}
      </section>
    </main>
  );
}
