"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { getServerEnv } from "@/config/env";
import {
  getEventAccessForUser,
  getActiveEventIdFromCookie
} from "@/features/event-context/server";
import {
  buildClientAccessEmail,
  buildDriverInvitationEmail,
  sendTransactionalEmail
} from "@/features/email/service";
import {
  activateClientMembershipFromAccessLink,
  activateMembershipForInvitation,
  auditAuthEvent,
  buildInvitationUrl,
  buildJoinUrl,
  getAccessLinkDetailsByToken,
  getInvitationDetailsByToken,
  invitationExpiresAt,
  setActiveEventAndRedirect,
  type DriverInvitationMetadata
} from "@/features/invitations/server";
import { getServerDictionary } from "@/i18n/server";
import { translate } from "@/i18n/dictionaries";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { checkRateLimit } from "@/lib/security/rate-limit";
import {
  generateSecureToken,
  hashToken,
  normalizeEmail
} from "@/lib/security/tokens";
import { addDriverSchema } from "@/lib/validation/operations";
import type { ActionResult } from "@/features/operations/types";
import type { AppRole } from "@/types/domain";

const optionalClientEmailSchema = z
  .string()
  .trim()
  .transform((value) => (value ? normalizeEmail(value) : ""))
  .pipe(z.string().email().or(z.literal("")));

function firstFormValue(formData: FormData, key: string): string {
  const value = formData.get(key);

  return typeof value === "string" ? value : "";
}

async function getInvitationTranslator() {
  const { dictionary } = await getServerDictionary();

  return (key: string, params?: Record<string, string | number>) =>
    translate(dictionary, key, params);
}

function getValidationMessage(
  message: string | undefined,
  t: (key: string, params?: Record<string, string | number>) => string,
  fallbackKey: string
) {
  if (!message) {
    return t(fallbackKey);
  }

  return message.startsWith("validation.") ? t(message) : message;
}

function preferredNameFromMetadata(metadata: unknown) {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
    return "";
  }

  const preferredName = (metadata as { preferredName?: unknown }).preferredName;

  return typeof preferredName === "string" ? preferredName : "";
}

async function getSignedInUser() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();

  return { supabase, user };
}

async function ensureCoordinator(eventId: string) {
  const { user } = await getSignedInUser();

  if (!user) {
    return null;
  }

  const activeEventId = await getActiveEventIdFromCookie();

  if (activeEventId !== eventId) {
    return null;
  }

  const access = await getEventAccessForUser(user.id, eventId);

  return access?.role === "coordinator" ? { access, user } : null;
}

async function findAuthUserByEmail(email: string) {
  const admin = createSupabaseAdminClient();
  const normalizedEmail = normalizeEmail(email);
  const { data } = await admin.auth.admin.listUsers({
    page: 1,
    perPage: 1000
  });

  return (
    data.users.find(
      (user) => user.email && normalizeEmail(user.email) === normalizedEmail
    ) ?? null
  );
}

async function sendDriverInviteAndPersistDelivery({
  eventName,
  expiresAt,
  invitationId,
  inviteUrl,
  invitedEmail,
  invitedName,
  inviterName,
  locale,
  organizationName
}: {
  eventName: string;
  expiresAt: string;
  invitationId: string;
  inviteUrl: string;
  invitedEmail: string;
  invitedName: string;
  inviterName: string;
  locale: "en" | "es";
  organizationName: string;
}) {
  const admin = createSupabaseAdminClient();
  const template = buildDriverInvitationEmail({
    acceptUrl: inviteUrl,
    eventName,
    expiresAt,
    invitedName,
    inviterName,
    locale,
    organizationName
  });
  const delivery = await sendTransactionalEmail({
    ...template,
    to: invitedEmail
  });

  await admin
    .from("event_invitations")
    .update({
      email_delivery_error: delivery.error ?? null,
      email_delivery_status: delivery.status,
      last_sent_at: new Date().toISOString()
    })
    .eq("id", invitationId);

  return delivery;
}

export async function createDriverInvitationAction(
  input: unknown
): Promise<ActionResult> {
  const t = await getInvitationTranslator();
  const parsed = addDriverSchema.safeParse(input);

  if (!parsed.success) {
    return {
      message: getValidationMessage(
        parsed.error.issues[0]?.message,
        t,
        "actions.reviewDriver"
      ),
      status: "error"
    };
  }

  const coordinator = await ensureCoordinator(parsed.data.eventId);

  if (!coordinator) {
    return {
      message: t("actions.coordinatorPermission"),
      status: "error"
    };
  }

  const normalizedEmail = normalizeEmail(parsed.data.email);
  const rateLimit = checkRateLimit({
    key: `driver-invite:${coordinator.user.id}:${parsed.data.eventId}:${normalizedEmail}`,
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

  const admin = createSupabaseAdminClient();
  const existingUser = await findAuthUserByEmail(normalizedEmail);

  if (existingUser) {
    const { data: existingMembership } = await admin
      .from("event_memberships")
      .select("*")
      .eq("event_id", parsed.data.eventId)
      .eq("user_id", existingUser.id)
      .eq("role", "driver")
      .maybeSingle();

    if (existingMembership?.status === "active") {
      return {
        message: t("invitations.driverAlreadyActive"),
        status: "error"
      };
    }

    if (
      existingMembership?.status === "disabled" ||
      existingMembership?.status === "revoked"
    ) {
      return {
        message: t("invitations.membershipBlocked"),
        status: "error"
      };
    }
  }

  const token = generateSecureToken();
  const expiresAt = invitationExpiresAt();
  const metadata: DriverInvitationMetadata = {
    assignedVehicleId: parsed.data.assignedVehicleId,
    internalCode: parsed.data.internalCode,
    notes: parsed.data.notes,
    phone: parsed.data.phone,
    preferredName: `${parsed.data.firstName} ${parsed.data.lastName}`.trim(),
    shiftEndsAt: parsed.data.shiftEndsAt,
    shiftStartedAt: parsed.data.shiftStartedAt,
    standbyFrequencyMinutes: parsed.data.standbyFrequencyMinutes ?? null,
    standbyInstructions: parsed.data.standbyInstructions,
    standbyLocationId: parsed.data.standbyLocationId,
    standbyMode: parsed.data.standbyMode,
    standbyRouteDescription: parsed.data.standbyRouteDescription,
    status: parsed.data.status
  };
  const { data: pendingInvitation } = await admin
    .from("event_invitations")
    .select("*")
    .eq("event_id", parsed.data.eventId)
    .eq("normalized_email", normalizedEmail)
    .eq("role", "driver")
    .eq("status", "pending")
    .maybeSingle();
  const invitationPayload = {
    email: parsed.data.email.trim(),
    event_id: parsed.data.eventId,
    expires_at: expiresAt,
    invited_by: coordinator.user.id,
    metadata,
    normalized_email: normalizedEmail,
    organization_id: coordinator.access.event.organization_id,
    preferred_locale: parsed.data.preferredLocale,
    role: "driver" as AppRole,
    status: "pending" as const,
    token_hash: hashToken(token)
  };
  const { data: invitation, error } = pendingInvitation
    ? await admin
        .from("event_invitations")
        .update({
          ...invitationPayload,
          resend_count: pendingInvitation.resend_count + 1,
          revoked_at: null
        })
        .eq("id", pendingInvitation.id)
        .select("*")
        .single()
    : await admin
        .from("event_invitations")
        .insert(invitationPayload)
        .select("*")
        .single();

  if (error || !invitation) {
    return {
      message: t("invitations.createFailed"),
      status: "error"
    };
  }

  const inviteUrl = buildInvitationUrl(token);
  const delivery = await sendDriverInviteAndPersistDelivery({
    eventName: coordinator.access.event.name,
    expiresAt,
    invitationId: invitation.id,
    inviteUrl,
    invitedEmail: parsed.data.email,
    invitedName: metadata.preferredName,
    inviterName: coordinator.user.email ?? "Veyro",
    locale: parsed.data.preferredLocale,
    organizationName: coordinator.access.organization?.name ?? "Veyro"
  });

  await auditAuthEvent({
    action: pendingInvitation ? "invitation.resent" : "invitation.created",
    actorUserId: coordinator.user.id,
    eventId: parsed.data.eventId,
    metadata: {
      deliveryStatus: delivery.status,
      invitationId: invitation.id,
      role: "driver"
    }
  });

  revalidatePath("/coordinator/drivers");

  return {
    detail:
      delivery.status === "sent"
        ? undefined
        : t("invitations.copyLinkDetail", { url: inviteUrl }),
    id: invitation.id,
    message:
      delivery.status === "sent"
        ? t("invitations.driverInviteSent")
        : delivery.status === "not_configured"
          ? t("invitations.driverInviteCreatedNoEmail")
          : t("invitations.driverInviteEmailFailed"),
    status: "success"
  };
}

export async function revokeInvitationAction(
  formData: FormData
): Promise<ActionResult> {
  const t = await getInvitationTranslator();
  const invitationId = firstFormValue(formData, "invitationId");
  const eventId = firstFormValue(formData, "eventId");
  const coordinator = await ensureCoordinator(eventId);

  if (!coordinator) {
    return {
      message: t("actions.coordinatorPermission"),
      status: "error"
    };
  }

  const admin = createSupabaseAdminClient();
  const { data: revokedInvitation, error } = await admin
    .from("event_invitations")
    .update({
      revoked_at: new Date().toISOString(),
      status: "revoked",
      token_hash: hashToken(generateSecureToken())
    })
    .eq("id", invitationId)
    .eq("event_id", eventId)
    .in("status", ["pending", "expired"])
    .select("id")
    .single();

  if (error || !revokedInvitation) {
    return {
      message: t("invitations.resendUnavailable"),
      status: "error"
    };
  }

  await auditAuthEvent({
    action: "invitation.revoked",
    actorUserId: coordinator.user.id,
    eventId,
    metadata: { invitationId }
  });

  revalidatePath("/coordinator/drivers");

  return {
    id: invitationId,
    message: t("invitations.revoked"),
    status: "success"
  };
}

export async function revokeInvitationStateAction(
  _previousState: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  return revokeInvitationAction(formData);
}

export async function resendInvitationAction(
  _previousState: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const t = await getInvitationTranslator();
  const invitationId = firstFormValue(formData, "invitationId");
  const eventId = firstFormValue(formData, "eventId");
  const coordinator = await ensureCoordinator(eventId);

  if (!coordinator) {
    return {
      message: t("actions.coordinatorPermission"),
      status: "error"
    };
  }

  const rateLimit = checkRateLimit({
    key: `driver-invite-resend:${coordinator.user.id}:${invitationId}`,
    limit: 3,
    windowMs: 10 * 60 * 1000
  });

  if (rateLimit.limited) {
    return {
      message: t("auth.rateLimited", {
        seconds: rateLimit.retryAfterSeconds
      }),
      status: "error"
    };
  }

  const admin = createSupabaseAdminClient();
  const { data: invitation } = await admin
    .from("event_invitations")
    .select("*")
    .eq("id", invitationId)
    .eq("event_id", eventId)
    .eq("role", "driver")
    .maybeSingle();

  if (
    !invitation ||
    invitation.status === "accepted" ||
    invitation.status === "revoked"
  ) {
    return {
      message: t("invitations.resendUnavailable"),
      status: "error"
    };
  }

  const token = generateSecureToken();
  const expiresAt = invitationExpiresAt();
  const { data: refreshedInvitation, error } = await admin
    .from("event_invitations")
    .update({
      email_delivery_error: null,
      email_delivery_status: "pending",
      expires_at: expiresAt,
      resend_count: invitation.resend_count + 1,
      revoked_at: null,
      status: "pending",
      token_hash: hashToken(token)
    })
    .eq("id", invitation.id)
    .in("status", ["pending", "expired"])
    .select("*")
    .single();

  if (error || !refreshedInvitation) {
    return {
      message: t("invitations.resendUnavailable"),
      status: "error"
    };
  }

  const inviteUrl = buildInvitationUrl(token);
  const delivery = await sendDriverInviteAndPersistDelivery({
    eventName: coordinator.access.event.name,
    expiresAt,
    invitationId: invitation.id,
    inviteUrl,
    invitedEmail: invitation.email,
    invitedName: preferredNameFromMetadata(invitation.metadata),
    inviterName: coordinator.user.email ?? "Veyro",
    locale: invitation.preferred_locale,
    organizationName: coordinator.access.organization?.name ?? "Veyro"
  });

  await auditAuthEvent({
    action: "invitation.resent",
    actorUserId: coordinator.user.id,
    eventId,
    metadata: {
      deliveryStatus: delivery.status,
      invitationId: invitation.id,
      role: "driver"
    }
  });

  revalidatePath("/coordinator/drivers");

  return {
    detail:
      delivery.status === "sent"
        ? undefined
        : t("invitations.copyLinkDetail", { url: inviteUrl }),
    id: invitation.id,
    message:
      delivery.status === "sent"
        ? t("invitations.invitationResent")
        : delivery.status === "not_configured"
          ? t("invitations.invitationResentNoEmail")
          : t("invitations.invitationResentEmailFailed"),
    status: "success"
  };
}

export async function acceptInvitationAction(formData: FormData) {
  const token = firstFormValue(formData, "token");
  const details = await getInvitationDetailsByToken(token);
  const { user } = await getSignedInUser();

  if (!user) {
    redirect(`/login?next=/invite/${encodeURIComponent(token)}`);
  }

  if (!details || !user.email) {
    redirect("/invite/invalid");
  }

  const result = await activateMembershipForInvitation({
    invitation: details.invitation,
    userEmail: user.email,
    userId: user.id
  });

  if (result.error) {
    redirect(`/invite/${encodeURIComponent(token)}?error=${result.error}`);
  }

  const nextPath = await setActiveEventAndRedirect(
    details.invitation.event_id,
    result.role
  );
  redirect(nextPath);
}

export async function joinEventAsClientAction(formData: FormData) {
  const token = firstFormValue(formData, "token");
  const details = await getAccessLinkDetailsByToken(token);
  const { user } = await getSignedInUser();

  if (!user) {
    redirect(`/login?next=/join/${encodeURIComponent(token)}`);
  }

  if (!details) {
    redirect("/join/invalid");
  }

  const result = await activateClientMembershipFromAccessLink({
    accessLink: details.accessLink,
    userId: user.id
  });

  if (result.error) {
    redirect(`/join/${encodeURIComponent(token)}?error=${result.error}`);
  }

  const nextPath = await setActiveEventAndRedirect(
    details.accessLink.event_id,
    "client"
  );
  redirect(nextPath);
}

export async function regenerateClientAccessLinkAction(
  _previousState: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const t = await getInvitationTranslator();
  const eventId = firstFormValue(formData, "eventId");
  const parsedClientEmail = optionalClientEmailSchema.safeParse(
    firstFormValue(formData, "clientEmail")
  );

  if (!parsedClientEmail.success) {
    return {
      message: t("validation.emailRequired"),
      status: "error"
    } satisfies ActionResult;
  }

  const clientEmail = parsedClientEmail.data;
  const coordinator = await ensureCoordinator(eventId);

  if (!coordinator) {
    return {
      message: t("actions.coordinatorPermission"),
      status: "error"
    } satisfies ActionResult;
  }

  if (clientEmail) {
    const rateLimit = checkRateLimit({
      key: `client-access-email:${coordinator.user.id}:${eventId}:${clientEmail}`,
      limit: 5,
      windowMs: 60 * 60 * 1000
    });

    if (rateLimit.limited) {
      return {
        message: t("auth.rateLimited", {
          seconds: rateLimit.retryAfterSeconds
        }),
        status: "error"
      } satisfies ActionResult;
    }
  }

  const admin = createSupabaseAdminClient();
  const token = generateSecureToken();
  const accessLinkConfig = getServerEnv();
  const expiresAt = new Date(
    Date.now() + accessLinkConfig.CLIENT_ACCESS_LINK_TTL_DAYS * 86_400_000
  ).toISOString();
  await admin
    .from("event_access_links")
    .update({
      revoked_at: new Date().toISOString(),
      status: "revoked"
    })
    .eq("event_id", eventId)
    .eq("status", "active");

  const { data: accessLink, error } = await admin
    .from("event_access_links")
    .insert({
      event_id: eventId,
      organization_id: coordinator.access.event.organization_id,
      role: "client",
      status: "active",
      token_hash: hashToken(token),
      created_by: coordinator.user.id,
      expires_at: expiresAt,
      max_uses: accessLinkConfig.CLIENT_ACCESS_LINK_MAX_USES
    })
    .select("*")
    .single();

  if (error || !accessLink) {
    return {
      message: t("invitations.accessLinkFailed"),
      status: "error"
    } satisfies ActionResult;
  }

  await auditAuthEvent({
    action: "join_link.regenerated",
    actorUserId: coordinator.user.id,
    eventId,
    metadata: { accessLinkId: accessLink.id }
  });

  revalidatePath("/coordinator/dashboard");

  if (clientEmail) {
    const joinUrl = buildJoinUrl(token);
    const { locale } = await getServerDictionary();
    const template = buildClientAccessEmail({
      accessUrl: joinUrl,
      eventName: coordinator.access.event.name,
      locale,
      organizationName: coordinator.access.organization?.name ?? "Veyro"
    });
    const delivery = await sendTransactionalEmail({
      ...template,
      to: clientEmail
    });

    await auditAuthEvent({
      action: "join_link.email_attempted",
      actorUserId: coordinator.user.id,
      eventId,
      metadata: {
        accessLinkId: accessLink.id,
        deliveryStatus: delivery.status,
        provider: delivery.provider ?? "none"
      }
    });

    return {
      detail:
        delivery.status === "sent"
          ? undefined
          : t("invitations.copyLinkDetail", { url: joinUrl }),
      id: accessLink.id,
      message:
        delivery.status === "sent"
          ? t("invitations.clientAccessEmailSent")
          : t("invitations.clientAccessEmailFallback"),
      status: "success"
    } satisfies ActionResult;
  }

  return {
    detail: t("invitations.copyLinkDetail", { url: buildJoinUrl(token) }),
    id: accessLink.id,
    message: t("invitations.accessLinkReady"),
    status: "success"
  } satisfies ActionResult;
}
