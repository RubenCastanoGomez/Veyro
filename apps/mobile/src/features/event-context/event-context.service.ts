import type { SupabaseClient } from "@supabase/supabase-js";

import {
  mobileEventMembershipSchema,
  mobileUserProfileSchema,
  type MobileEventMembership,
  type MobileUserProfile
} from "@veyro/api-contracts";
import type { Database } from "@veyro/database-types";
import type { AppRole } from "@veyro/domain";

import type { EventContextErrorCode } from "./event-context.types";

export class EventContextServiceError extends Error {
  constructor(readonly code: EventContextErrorCode) {
    super(code);
    this.name = "EventContextServiceError";
  }
}

function mapDataError(error: unknown): EventContextServiceError {
  const message =
    error instanceof Error ? error.message.toLowerCase() : String(error);
  const code =
    error && typeof error === "object" && "code" in error
      ? String(error.code)
      : "";

  if (
    message.includes("network") ||
    message.includes("fetch") ||
    message.includes("timeout")
  ) {
    return new EventContextServiceError("network_unavailable");
  }

  if (code === "42501" || message.includes("permission")) {
    return new EventContextServiceError("access_denied");
  }

  return new EventContextServiceError("unexpected");
}

const roleRank: Record<AppRole, number> = {
  client: 1,
  driver: 2,
  coordinator: 3
};

export function deduplicateMemberships(
  memberships: MobileEventMembership[]
): MobileEventMembership[] {
  const byEvent = new Map<string, MobileEventMembership>();

  for (const membership of memberships) {
    const current = byEvent.get(membership.eventId);

    if (!current || roleRank[membership.role] > roleRank[current.role]) {
      byEvent.set(membership.eventId, membership);
    }
  }

  return [...byEvent.values()].sort((left, right) => {
    const leftStart = left.startsAt
      ? new Date(left.startsAt).getTime()
      : Number.MAX_SAFE_INTEGER;
    const rightStart = right.startsAt
      ? new Date(right.startsAt).getTime()
      : Number.MAX_SAFE_INTEGER;

    return (
      leftStart - rightStart || left.eventName.localeCompare(right.eventName)
    );
  });
}

export function resolveInitialMembership(
  memberships: MobileEventMembership[],
  persistedEventId: string | null
) {
  if (memberships.length === 1) {
    return memberships[0] ?? null;
  }

  return (
    memberships.find((membership) => membership.eventId === persistedEventId) ??
    null
  );
}

export async function fetchMobileProfile(
  client: SupabaseClient<Database>,
  userId: string
): Promise<MobileUserProfile> {
  const { data, error } = await client
    .from("profiles")
    .select("id, full_name")
    .eq("id", userId)
    .maybeSingle();

  if (error) {
    throw mapDataError(error);
  }

  if (!data) {
    throw new EventContextServiceError("profile_not_found");
  }

  return mobileUserProfileSchema.parse({
    avatarUrl: null,
    fullName: data.full_name,
    id: data.id,
    preferredLanguage: null
  });
}

export async function fetchMobileMemberships(
  client: SupabaseClient<Database>,
  userId: string
): Promise<MobileEventMembership[]> {
  const { data: membershipRows, error: membershipsError } = await client
    .from("event_memberships")
    .select("id, event_id, user_id, role, status")
    .eq("user_id", userId)
    .eq("status", "active");

  if (membershipsError) {
    throw mapDataError(membershipsError);
  }

  if (!membershipRows.length) {
    return [];
  }

  const eventIds = [...new Set(membershipRows.map((row) => row.event_id))];
  const { data: eventRows, error: eventsError } = await client
    .from("events")
    .select("id, organization_id, name, starts_at, ends_at, timezone, status")
    .in("id", eventIds)
    .eq("status", "active");

  if (eventsError) {
    throw mapDataError(eventsError);
  }

  const organizationIds = [
    ...new Set(eventRows.map((row) => row.organization_id))
  ];
  const { data: organizationRows, error: organizationsError } =
    organizationIds.length > 0
      ? await client
          .from("organizations")
          .select("id, name")
          .in("id", organizationIds)
      : { data: [], error: null };

  if (organizationsError) {
    throw mapDataError(organizationsError);
  }

  const events = new Map(eventRows.map((event) => [event.id, event]));
  const organizations = new Map(
    organizationRows.map((organization) => [organization.id, organization.name])
  );

  const normalized = membershipRows.flatMap((row) => {
    const event = events.get(row.event_id);

    if (!event || row.status !== "active") {
      return [];
    }

    return [
      mobileEventMembershipSchema.parse({
        endsAt: event.ends_at,
        eventId: event.id,
        eventName: event.name,
        eventStatus: event.status,
        membershipId: row.id,
        organizationId: event.organization_id,
        organizationName: organizations.get(event.organization_id) ?? null,
        role: row.role,
        startsAt: event.starts_at,
        status: "active",
        timezone: event.timezone
      })
    ];
  });

  return deduplicateMemberships(normalized);
}
