import { cookies } from "next/headers";

import { getAppBaseUrl } from "@/config/env";
import {
  activeEventCookieName,
  dashboardPathForEventRole,
  getActiveEventCookieOptions
} from "@/features/event-context/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { hashToken, normalizeEmail } from "@/lib/security/tokens";
import type { Database, Json } from "@/types/database";
import type { AppRole } from "@/types/domain";

export const invitationTtlHours = 72;

type EventInvitationRow =
  Database["public"]["Tables"]["event_invitations"]["Row"];
type EventAccessLinkRow =
  Database["public"]["Tables"]["event_access_links"]["Row"];
type EventRow = Database["public"]["Tables"]["events"]["Row"];
type OrganizationRow = Database["public"]["Tables"]["organizations"]["Row"];

export type DriverInvitationMetadata = {
  assignedVehicleId: string | null;
  internalCode: string | null;
  notes: string | null;
  phone: string | null;
  preferredName: string;
  shiftEndsAt: string | null;
  shiftStartedAt: string | null;
  standbyFrequencyMinutes: number | null;
  standbyInstructions: string | null;
  standbyLocationId: string | null;
  standbyMode: "general_availability" | "scheduled_pickup" | "shuttle_rotation";
  standbyRouteDescription: string | null;
  status:
    | "off_shift"
    | "available"
    | "standby"
    | "reserved"
    | "en_route_to_pickup"
    | "waiting"
    | "transporting"
    | "break"
    | "incident"
    | "offline";
};

export type InvitationDetails = {
  event: EventRow;
  invitation: EventInvitationRow;
  organization: OrganizationRow;
};

export type AccessLinkDetails = {
  accessLink: EventAccessLinkRow;
  event: EventRow;
  organization: OrganizationRow;
};

export function buildInvitationUrl(token: string) {
  return `${getAppBaseUrl()}/invite/${encodeURIComponent(token)}`;
}

export function buildJoinUrl(token: string) {
  return `${getAppBaseUrl()}/join/${encodeURIComponent(token)}`;
}

export function invitationExpiresAt(date = new Date()) {
  return new Date(
    date.getTime() + invitationTtlHours * 60 * 60 * 1000
  ).toISOString();
}

function isExpired(expiresAt: string | null) {
  return expiresAt ? new Date(expiresAt).getTime() < Date.now() : false;
}

export async function auditAuthEvent({
  action,
  actorUserId,
  eventId,
  metadata,
  subjectUserId
}: {
  action: string;
  actorUserId?: string | null;
  eventId?: string | null;
  metadata?: Json;
  subjectUserId?: string | null;
}) {
  const admin = createSupabaseAdminClient();

  await admin.from("auth_audit_logs").insert({
    action,
    actor_user_id: actorUserId ?? null,
    event_id: eventId ?? null,
    metadata: metadata ?? {},
    subject_user_id: subjectUserId ?? null
  });
}

async function loadEventAndOrganization(eventId: string) {
  const admin = createSupabaseAdminClient();
  const { data: event } = await admin
    .from("events")
    .select("*")
    .eq("id", eventId)
    .maybeSingle();

  if (!event) {
    return null;
  }

  const { data: organization } = await admin
    .from("organizations")
    .select("*")
    .eq("id", event.organization_id)
    .maybeSingle();

  if (!organization) {
    return null;
  }

  return { event, organization };
}

export async function getInvitationDetailsByToken(
  token: string
): Promise<InvitationDetails | null> {
  const admin = createSupabaseAdminClient();
  const tokenHash = hashToken(token);
  const { data: invitation } = await admin
    .from("event_invitations")
    .select("*")
    .eq("token_hash", tokenHash)
    .maybeSingle();

  if (!invitation) {
    return null;
  }

  if (invitation.status === "pending" && isExpired(invitation.expires_at)) {
    await admin
      .from("event_invitations")
      .update({ status: "expired" })
      .eq("id", invitation.id)
      .eq("status", "pending");

    return {
      ...(await getInvitationDetailsByToken(token))!
    };
  }

  const context = await loadEventAndOrganization(invitation.event_id);

  return context
    ? {
        event: context.event,
        invitation,
        organization: context.organization
      }
    : null;
}

export async function getAccessLinkDetailsByToken(
  token: string
): Promise<AccessLinkDetails | null> {
  const admin = createSupabaseAdminClient();
  const tokenHash = hashToken(token);
  const { data: accessLink } = await admin
    .from("event_access_links")
    .select("*")
    .eq("token_hash", tokenHash)
    .maybeSingle();

  if (!accessLink) {
    return null;
  }

  if (accessLink.status === "active" && isExpired(accessLink.expires_at)) {
    await admin
      .from("event_access_links")
      .update({ status: "expired" })
      .eq("id", accessLink.id)
      .eq("status", "active");

    return {
      ...(await getAccessLinkDetailsByToken(token))!
    };
  }

  const context = await loadEventAndOrganization(accessLink.event_id);

  return context
    ? {
        accessLink,
        event: context.event,
        organization: context.organization
      }
    : null;
}

function driverMetadataFromJson(value: Json): DriverInvitationMetadata {
  const metadata =
    value && typeof value === "object" && !Array.isArray(value) ? value : {};
  const record = metadata as Record<string, Json | undefined>;

  return {
    assignedVehicleId:
      typeof record.assignedVehicleId === "string"
        ? record.assignedVehicleId
        : null,
    internalCode:
      typeof record.internalCode === "string" ? record.internalCode : null,
    notes: typeof record.notes === "string" ? record.notes : null,
    phone: typeof record.phone === "string" ? record.phone : null,
    preferredName:
      typeof record.preferredName === "string" ? record.preferredName : "",
    shiftEndsAt:
      typeof record.shiftEndsAt === "string" ? record.shiftEndsAt : null,
    shiftStartedAt:
      typeof record.shiftStartedAt === "string" ? record.shiftStartedAt : null,
    standbyFrequencyMinutes:
      typeof record.standbyFrequencyMinutes === "number"
        ? record.standbyFrequencyMinutes
        : null,
    standbyInstructions:
      typeof record.standbyInstructions === "string"
        ? record.standbyInstructions
        : null,
    standbyLocationId:
      typeof record.standbyLocationId === "string"
        ? record.standbyLocationId
        : null,
    standbyMode:
      record.standbyMode === "scheduled_pickup" ||
      record.standbyMode === "shuttle_rotation"
        ? record.standbyMode
        : "general_availability",
    standbyRouteDescription:
      typeof record.standbyRouteDescription === "string"
        ? record.standbyRouteDescription
        : null,
    status:
      typeof record.status === "string" &&
      [
        "off_shift",
        "available",
        "standby",
        "reserved",
        "en_route_to_pickup",
        "waiting",
        "transporting",
        "break",
        "incident",
        "offline"
      ].includes(record.status)
        ? (record.status as DriverInvitationMetadata["status"])
        : "off_shift"
  };
}

export async function setActiveEventAndRedirect(
  eventId: string,
  role: AppRole
) {
  const cookieStore = await cookies();
  cookieStore.set(
    activeEventCookieName,
    eventId,
    getActiveEventCookieOptions()
  );

  return dashboardPathForEventRole(role);
}

export async function activateMembershipForInvitation({
  invitation,
  userEmail,
  userId
}: {
  invitation: EventInvitationRow;
  userEmail: string;
  userId: string;
}) {
  const admin = createSupabaseAdminClient();
  const normalizedUserEmail = normalizeEmail(userEmail);

  if (normalizedUserEmail !== invitation.normalized_email) {
    return {
      error: "email_mismatch" as const,
      role: invitation.role
    };
  }

  if (invitation.status === "revoked") {
    return { error: "revoked" as const, role: invitation.role };
  }

  if (
    invitation.status === "expired" ||
    (invitation.status === "pending" && isExpired(invitation.expires_at))
  ) {
    await admin
      .from("event_invitations")
      .update({ status: "expired" })
      .eq("id", invitation.id)
      .eq("status", "pending");

    return { error: "expired" as const, role: invitation.role };
  }

  const isRepeatAcceptance =
    invitation.status === "accepted" && invitation.accepted_by === userId;

  if (invitation.status === "accepted" && !isRepeatAcceptance) {
    return { error: "already_accepted" as const, role: invitation.role };
  }

  const { data: existingMembership } = await admin
    .from("event_memberships")
    .select("*")
    .eq("event_id", invitation.event_id)
    .eq("user_id", userId)
    .eq("role", invitation.role)
    .maybeSingle();

  if (
    existingMembership?.status === "disabled" ||
    existingMembership?.status === "revoked"
  ) {
    return { error: "membership_blocked" as const, role: invitation.role };
  }

  const joinedAt = existingMembership?.joined_at ?? new Date().toISOString();

  if (existingMembership) {
    await admin
      .from("event_memberships")
      .update({
        joined_at: joinedAt,
        status: "active"
      })
      .eq("id", existingMembership.id);
  } else {
    await admin.from("event_memberships").insert({
      event_id: invitation.event_id,
      joined_at: joinedAt,
      role: invitation.role,
      status: "active",
      user_id: userId
    });
  }

  if (invitation.role === "driver") {
    const metadata = driverMetadataFromJson(invitation.metadata);
    const { data: existingDriver } = await admin
      .from("drivers")
      .select("id")
      .eq("event_id", invitation.event_id)
      .eq("user_id", userId)
      .maybeSingle();

    const driverPayload = {
      assigned_vehicle_id: metadata.assignedVehicleId,
      event_id: invitation.event_id,
      shift_ends_at: metadata.shiftEndsAt,
      shift_started_at: metadata.shiftStartedAt,
      standby_frequency_minutes: metadata.standbyFrequencyMinutes,
      standby_instructions: metadata.standbyInstructions,
      standby_location_id: metadata.standbyLocationId,
      standby_mode: metadata.standbyMode,
      standby_route_description: metadata.standbyRouteDescription,
      status: metadata.status,
      user_id: userId
    };

    const { data: driver } = existingDriver
      ? await admin
          .from("drivers")
          .update(driverPayload)
          .eq("id", existingDriver.id)
          .select("id")
          .single()
      : await admin.from("drivers").insert(driverPayload).select("id").single();

    if (driver?.id && metadata.assignedVehicleId) {
      await admin
        .from("vehicles")
        .update({
          current_driver_id: driver.id,
          status: "assigned"
        })
        .eq("id", metadata.assignedVehicleId)
        .eq("event_id", invitation.event_id);
    }
  }

  if (!isRepeatAcceptance) {
    await admin
      .from("event_invitations")
      .update({
        accepted_at: new Date().toISOString(),
        accepted_by: userId,
        status: "accepted"
      })
      .eq("id", invitation.id)
      .eq("status", "pending");

    await auditAuthEvent({
      action: "invitation.accepted",
      eventId: invitation.event_id,
      metadata: {
        invitationId: invitation.id,
        role: invitation.role
      },
      subjectUserId: userId
    });
  }

  return { error: null, role: invitation.role };
}

export async function activateClientMembershipFromAccessLink({
  accessLink,
  userId
}: {
  accessLink: EventAccessLinkRow;
  userId: string;
}) {
  const admin = createSupabaseAdminClient();

  if (accessLink.status === "revoked") {
    return { error: "revoked" as const };
  }

  if (
    accessLink.status === "expired" ||
    (accessLink.expires_at && isExpired(accessLink.expires_at))
  ) {
    await admin
      .from("event_access_links")
      .update({ status: "expired" })
      .eq("id", accessLink.id)
      .eq("status", "active");

    return { error: "expired" as const };
  }

  if (accessLink.max_uses && accessLink.use_count >= accessLink.max_uses) {
    return { error: "expired" as const };
  }

  const { data: existingMembership } = await admin
    .from("event_memberships")
    .select("*")
    .eq("event_id", accessLink.event_id)
    .eq("user_id", userId)
    .eq("role", "client")
    .maybeSingle();

  if (
    existingMembership?.status === "disabled" ||
    existingMembership?.status === "revoked"
  ) {
    return { error: "membership_blocked" as const };
  }

  if (existingMembership?.status === "active") {
    return { error: null };
  }

  const joinedAt = existingMembership?.joined_at ?? new Date().toISOString();

  if (existingMembership) {
    await admin
      .from("event_memberships")
      .update({
        joined_at: joinedAt,
        status: "active"
      })
      .eq("id", existingMembership.id);
  } else {
    await admin.from("event_memberships").insert({
      event_id: accessLink.event_id,
      joined_at: joinedAt,
      role: "client",
      status: "active",
      user_id: userId
    });
  }

  await admin
    .from("event_access_links")
    .update({ use_count: accessLink.use_count + 1 })
    .eq("id", accessLink.id);

  await auditAuthEvent({
    action: "join_link.accepted",
    eventId: accessLink.event_id,
    metadata: {
      accessLinkId: accessLink.id
    },
    subjectUserId: userId
  });

  return { error: null };
}
