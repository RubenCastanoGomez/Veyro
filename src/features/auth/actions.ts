"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { getAppBaseUrl } from "@/config/env";
import { legalConfig } from "@/config/legal";
import {
  activeEventCookieName,
  dashboardPathForEventRole,
  getActiveEventCookieOptions,
  getAvailableEventAccessForUser
} from "@/features/event-context/server";
import { getServerDictionary } from "@/i18n/server";
import { translate } from "@/i18n/dictionaries";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { normalizeEmail, safeRedirectPath } from "@/lib/security/tokens";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  registerSchema,
  resetPasswordSchema,
  signInSchema,
  updatePasswordSchema
} from "@/lib/validation/auth";
import type { AuthActionState } from "./action-state";

function firstFormValue(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function getAuthValidationMessage(
  message: string | undefined,
  t: (key: string, params?: Record<string, string | number>) => string,
  fallbackKey: string
) {
  if (!message) {
    return t(fallbackKey);
  }

  return message.startsWith("validation.") ? t(message) : message;
}

async function getAuthTranslator() {
  const { dictionary } = await getServerDictionary();

  return (key: string, params?: Record<string, string | number>) =>
    translate(dictionary, key, params);
}

export async function signInAction(
  _previousState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const t = await getAuthTranslator();
  const parsed = signInSchema.safeParse({
    email: firstFormValue(formData, "email"),
    next: firstFormValue(formData, "next"),
    password: firstFormValue(formData, "password")
  });

  if (!parsed.success) {
    return {
      message: getAuthValidationMessage(
        parsed.error.issues[0]?.message,
        t,
        "auth.reviewCredentials"
      ),
      status: "error"
    };
  }

  const normalizedEmail = normalizeEmail(parsed.data.email);
  const rateLimit = checkRateLimit({
    key: `sign-in:${normalizedEmail}`,
    limit: 10,
    windowMs: 15 * 60 * 1000
  });

  if (rateLimit.limited) {
    return {
      message: t("auth.rateLimited", {
        seconds: rateLimit.retryAfterSeconds
      }),
      status: "error"
    };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: normalizedEmail,
    password: parsed.data.password
  });

  if (error) {
    return {
      message: t("auth.loginFailed"),
      status: "error"
    };
  }

  const safeNext = safeRedirectPath(parsed.data.next);

  if (safeNext?.startsWith("/invite/") || safeNext?.startsWith("/join/")) {
    revalidatePath("/", "layout");
    redirect(safeNext);
  }

  const {
    data: { user }
  } = await supabase.auth.getUser();

  const availableEvents = user
    ? await getAvailableEventAccessForUser(user.id)
    : [];

  if (availableEvents.length === 1) {
    const [access] = availableEvents;
    const cookieStore = await cookies();
    cookieStore.set(
      activeEventCookieName,
      access.event.id,
      getActiveEventCookieOptions()
    );

    revalidatePath("/", "layout");
    redirect(dashboardPathForEventRole(access.role));
  }

  revalidatePath("/", "layout");
  redirect("/select-event");
}

export async function registerAction(
  _previousState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const t = await getAuthTranslator();
  const parsed = registerSchema.safeParse({
    acceptedTerms: formData.get("acceptedTerms") === "on",
    email: firstFormValue(formData, "email"),
    firstName: firstFormValue(formData, "firstName"),
    invitationToken: firstFormValue(formData, "invitationToken"),
    joinToken: firstFormValue(formData, "joinToken"),
    lastName: firstFormValue(formData, "lastName"),
    locale: firstFormValue(formData, "locale") || "en",
    password: firstFormValue(formData, "password"),
    passwordConfirmation: firstFormValue(formData, "passwordConfirmation")
  });

  if (!parsed.success) {
    const issue = parsed.error.issues[0];

    return {
      message: issue?.message?.startsWith("validation.")
        ? t(issue.message)
        : (issue?.message ?? t("auth.reviewRegistration")),
      status: "error"
    };
  }

  const normalizedEmail = normalizeEmail(parsed.data.email);
  const rateLimit = checkRateLimit({
    key: `register:${normalizedEmail}`,
    limit: 5,
    windowMs: 60 * 60 * 1000
  });

  if (rateLimit.limited) {
    return {
      message: t("auth.rateLimited", {
        seconds: rateLimit.retryAfterSeconds
      }),
      status: "error"
    };
  }

  const nextPath = parsed.data.invitationToken
    ? `/invite/${encodeURIComponent(parsed.data.invitationToken)}`
    : parsed.data.joinToken
      ? `/join/${encodeURIComponent(parsed.data.joinToken)}`
      : "/select-event";
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signUp({
    email: normalizedEmail,
    options: {
      data: {
        full_name: `${parsed.data.firstName} ${parsed.data.lastName}`.trim(),
        preferred_locale: parsed.data.locale,
        role: "client"
      },
      emailRedirectTo: `${getAppBaseUrl()}/auth/callback?next=${encodeURIComponent(nextPath)}`
    },
    password: parsed.data.password
  });

  if (error) {
    return {
      message: t("auth.registerSafeResponse"),
      status: "success"
    };
  }

  if (data.user?.identities?.length) {
    const admin = createSupabaseAdminClient();
    const { error: evidenceError } = await admin
      .from("legal_acceptances")
      .insert([
        {
          action: "accepted",
          document_type: "terms",
          document_version: legalConfig.versions.terms,
          source: "web",
          user_id: data.user.id
        },
        {
          action: "acknowledged",
          document_type: "privacy",
          document_version: legalConfig.versions.privacy,
          source: "web",
          user_id: data.user.id
        }
      ]);

    if (evidenceError) {
      await admin.auth.admin.deleteUser(data.user.id);
      return {
        message: t("auth.registerSafeResponse"),
        status: "success"
      };
    }
  }

  revalidatePath("/", "layout");
  redirect(`/verify-email?next=${encodeURIComponent(nextPath)}`);
}

export async function signOutAction() {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  const cookieStore = await cookies();
  cookieStore.delete(activeEventCookieName);
  revalidatePath("/", "layout");
  redirect("/login");
}

export async function resetPasswordAction(
  _previousState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const t = await getAuthTranslator();
  const parsed = resetPasswordSchema.safeParse({
    email: firstFormValue(formData, "email")
  });

  if (!parsed.success) {
    return {
      message: getAuthValidationMessage(
        parsed.error.issues[0]?.message,
        t,
        "auth.validEmailRequired"
      ),
      status: "error"
    };
  }

  const normalizedEmail = normalizeEmail(parsed.data.email);
  const rateLimit = checkRateLimit({
    key: `password-reset:${normalizedEmail}`,
    limit: 5,
    windowMs: 60 * 60 * 1000
  });

  if (rateLimit.limited) {
    return {
      message: t("auth.rateLimited", {
        seconds: rateLimit.retryAfterSeconds
      }),
      status: "error"
    };
  }

  const supabase = await createSupabaseServerClient();
  await supabase.auth.resetPasswordForEmail(normalizedEmail, {
    redirectTo: `${getAppBaseUrl()}/auth/callback?next=/reset-password`
  });

  return {
    message: t("auth.resetSent"),
    status: "success"
  };
}

export async function updatePasswordAction(
  _previousState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const t = await getAuthTranslator();
  const parsed = updatePasswordSchema.safeParse({
    password: firstFormValue(formData, "password"),
    passwordConfirmation: firstFormValue(formData, "passwordConfirmation")
  });

  if (!parsed.success) {
    const issue = parsed.error.issues[0];

    return {
      message: issue?.message?.startsWith("validation.")
        ? t(issue.message)
        : (issue?.message ?? t("auth.reviewPassword")),
      status: "error"
    };
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      message: t("auth.sessionMissing"),
      status: "error"
    };
  }

  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password
  });

  if (error) {
    return {
      message: t("auth.updatePasswordFailed"),
      status: "error"
    };
  }

  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/login?status=password_updated");
}
