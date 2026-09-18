import Link from "next/link";

import { Wordmark } from "@/components/brand/wordmark";
import { StatusPill } from "@/components/ui/status-pill";
import { getCurrentProfile } from "@/features/auth/guards";
import { joinEventAsClientAction } from "@/features/invitations/actions";
import { getAccessLinkDetailsByToken } from "@/features/invitations/server";
import { LanguageSwitcher } from "@/i18n/client";
import { translate } from "@/i18n/dictionaries";
import { getServerDictionary } from "@/i18n/server";

export const metadata = {
  robots: {
    follow: false,
    index: false
  }
};

type JoinPageProps = {
  params: Promise<{
    token: string;
  }>;
  searchParams: Promise<{
    error?: string;
  }>;
};

export default async function JoinPage({
  params,
  searchParams
}: JoinPageProps) {
  const [{ token }, { error }, { dictionary }, profile] = await Promise.all([
    params,
    searchParams,
    getServerDictionary(),
    getCurrentProfile()
  ]);
  const t = (key: string, values?: Record<string, string | number>) =>
    translate(dictionary, key, values);
  const details = await getAccessLinkDetailsByToken(token);
  const next = `/join/${encodeURIComponent(token)}`;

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
              {t("invitations.joinUnavailableTitle")}
            </h1>
            <p className="text-sm leading-6 text-muted">
              {t("invitations.joinUnavailableBody")}
            </p>
          </div>
        ) : (
          <div className="grid gap-5">
            <StatusPill
              tone={details.accessLink.status === "active" ? "info" : "warning"}
            >
              {t(`invitations.accessStatus.${details.accessLink.status}`)}
            </StatusPill>
            <div>
              <h1 className="text-2xl font-semibold text-ink">
                {t("invitations.joinTitle")}
              </h1>
              <p className="mt-2 text-sm leading-6 text-muted">
                {t("invitations.joinDescription", {
                  event: details.event.name,
                  organization: details.organization.name
                })}
              </p>
            </div>
            {error ? (
              <p className="rounded-2xl border border-danger/35 bg-danger/10 p-3 text-sm font-medium text-danger">
                {t(`invitations.errors.${error}`)}
              </p>
            ) : null}
            {profile ? (
              <form action={joinEventAsClientAction}>
                <input name="token" type="hidden" value={token} />
                <button
                  className="focus-ring h-11 w-full rounded-2xl border border-action/70 bg-action px-4 text-sm font-semibold text-action-foreground shadow-soft"
                  type="submit"
                >
                  {t("invitations.joinEvent")}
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
                  href={`/register?join=${encodeURIComponent(token)}&next=${encodeURIComponent(next)}`}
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
