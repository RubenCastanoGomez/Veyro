import Link from "next/link";
import { redirect } from "next/navigation";

import { Wordmark } from "@/components/brand/wordmark";
import { getCurrentProfile } from "@/features/auth/guards";
import { LanguageSwitcher } from "@/i18n/client";
import { translate } from "@/i18n/dictionaries";
import { getServerDictionary } from "@/i18n/server";

import { RegisterForm } from "./register-form";

export const dynamic = "force-dynamic";
export const metadata = {
  robots: {
    follow: false,
    index: false
  }
};

type RegisterPageProps = {
  searchParams: Promise<{
    invite?: string;
    join?: string;
    next?: string;
  }>;
};

function tokenFromNext(
  next: string | undefined,
  prefix: "/invite/" | "/join/"
) {
  if (!next?.startsWith(prefix)) {
    return "";
  }

  return decodeURIComponent(next.slice(prefix.length).split("?")[0] ?? "");
}

export default async function RegisterPage({
  searchParams
}: RegisterPageProps) {
  const [{ dictionary }, params, profile] = await Promise.all([
    getServerDictionary(),
    searchParams,
    getCurrentProfile()
  ]);
  const t = (key: string) => translate(dictionary, key);

  if (profile) {
    redirect("/select-event");
  }

  const invitationToken =
    params.invite || tokenFromNext(params.next, "/invite/");
  const joinToken = params.join || tokenFromNext(params.next, "/join/");

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <section className="glass-surface-strong w-full max-w-xl rounded-glass p-6">
        <div className="mb-6 flex items-start justify-between gap-3">
          <div>
            <Wordmark markClassName="h-8 w-8" />
            <h1 className="mt-2 text-2xl font-semibold text-ink">
              {t("auth.registerTitle")}
            </h1>
            <p className="mt-2 text-sm leading-6 text-muted">
              {t("auth.registerDescription")}
            </p>
          </div>
          <LanguageSwitcher compact />
        </div>
        <RegisterForm invitationToken={invitationToken} joinToken={joinToken} />
        <div className="mt-5 text-sm text-muted">
          <Link
            className="font-medium text-action"
            href={
              params.next
                ? `/login?next=${encodeURIComponent(params.next)}`
                : "/login"
            }
          >
            {t("auth.alreadyHaveAccount")}
          </Link>
        </div>
      </section>
    </main>
  );
}
