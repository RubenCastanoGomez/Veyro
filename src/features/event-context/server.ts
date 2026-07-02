import { cookies } from "next/headers";

import { getDashboardPath } from "@/features/auth/roles";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { Database } from "@/types/database";
import type { ActiveEventSummary, AppRole } from "@/types/domain";

type EventRow = Database["public"]["Tables"]["events"]["Row"];
type EventMembershipRow =
  Database["public"]["Tables"]["event_memberships"]["Row"];
type OrganizationRow = Database["public"]["Tables"]["organizations"]["Row"];

export const activeEventCookieName = "veyro_active_event_id";

export type EventAccess = {
  event: EventRow;
  membership: EventMembershipRow;
  organization: OrganizationRow | null;
  role: AppRole;
  summary: ActiveEventSummary;
};

const roleRank: Record<AppRole, number> = {
  client: 1,
  driver: 2,
  coordinator: 3
};

export function getActiveEventCookieOptions() {
  return {
    httpOnly: true,
    maxAge: 60 * 60 * 24 * 30,
    path: "/",
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production"
  };
}

export async function getActiveEventIdFromCookie() {
  const cookieStore = await cookies();

  return cookieStore.get(activeEventCookieName)?.value ?? null;
}

function choosePrimaryMemberships(memberships: EventMembershipRow[]) {
  const byEvent = new Map<string, EventMembershipRow>();

  for (const membership of memberships) {
    const current = byEvent.get(membership.event_id);

    if (!current || roleRank[membership.role] > roleRank[current.role]) {
      byEvent.set(membership.event_id, membership);
    }
  }

  return Array.from(byEvent.values());
}

function toSummary({
  event,
  organization,
  role
}: {
  event: EventRow;
  organization: OrganizationRow | null;
  role: AppRole;
}): ActiveEventSummary {
  return {
    endsAt: event.ends_at,
    id: event.id,
    name: event.name,
    organizationId: event.organization_id,
    organizationName: organization?.name ?? null,
    role,
    startsAt: event.starts_at,
    status: event.status,
    timezone: event.timezone
  };
}

export async function getAvailableEventAccessForUser(
  userId: string
): Promise<EventAccess[]> {
  const supabase = await createSupabaseServerClient();
  const { data: memberships } = await supabase
    .from("event_memberships")
    .select("*")
    .eq("user_id", userId)
    .eq("status", "active")
    .order("created_at", { ascending: false });

  const primaryMemberships = choosePrimaryMemberships(memberships ?? []);
  const eventIds = primaryMemberships.map((membership) => membership.event_id);

  if (eventIds.length === 0) {
    return [];
  }

  const { data: events } = await supabase
    .from("events")
    .select("*")
    .in("id", eventIds)
    .eq("status", "active")
    .order("starts_at", { ascending: true, nullsFirst: false });

  const safeEvents = events ?? [];
  const organizationIds = Array.from(
    new Set(safeEvents.map((event) => event.organization_id))
  );
  const { data: organizations } =
    organizationIds.length > 0
      ? await supabase
          .from("organizations")
          .select("*")
          .in("id", organizationIds)
      : { data: [] as OrganizationRow[] };
  const membershipByEventId = new Map(
    primaryMemberships.map((membership) => [membership.event_id, membership])
  );
  const organizationById = new Map(
    (organizations ?? []).map((organization) => [organization.id, organization])
  );

  return safeEvents.flatMap((event) => {
    const membership = membershipByEventId.get(event.id);

    if (!membership) {
      return [];
    }

    const organization = organizationById.get(event.organization_id) ?? null;
    const role = membership.role;

    return [
      {
        event,
        membership,
        organization,
        role,
        summary: toSummary({ event, organization, role })
      }
    ];
  });
}

export async function getEventAccessForUser(
  userId: string,
  eventId: string
): Promise<EventAccess | null> {
  const availableEvents = await getAvailableEventAccessForUser(userId);

  return availableEvents.find((access) => access.event.id === eventId) ?? null;
}

export async function resolveActiveEventForUser(userId: string) {
  const availableEvents = await getAvailableEventAccessForUser(userId);
  const activeEventId = await getActiveEventIdFromCookie();
  const activeEvent = activeEventId
    ? (availableEvents.find((access) => access.event.id === activeEventId) ??
      null)
    : null;

  return {
    activeEvent,
    activeEventId,
    availableEvents
  };
}

export function dashboardPathForEventRole(role: AppRole) {
  return getDashboardPath(role);
}
