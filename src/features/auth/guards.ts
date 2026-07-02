import { redirect } from "next/navigation";

import {
  dashboardPathForEventRole,
  resolveActiveEventForUser
} from "@/features/event-context/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { AppRole, AuthenticatedProfile } from "@/types/domain";

export async function getCurrentProfile(): Promise<AuthenticatedProfile | null> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();

  if (!user) {
    return null;
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id, organization_id, role, full_name, phone")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError || !profile) {
    return null;
  }

  const { data: memberships } = await supabase
    .from("event_memberships")
    .select("event_id, role, status")
    .eq("user_id", user.id);

  const resolvedMemberships =
    memberships?.map((membership) => ({
      eventId: membership.event_id,
      role: membership.role,
      status: membership.status
    })) ?? [];
  const eventContext = await resolveActiveEventForUser(user.id);

  return {
    activeEvent: eventContext.activeEvent?.summary ?? null,
    availableEvents: eventContext.availableEvents.map(
      (access) => access.summary
    ),
    id: profile.id,
    organizationId: profile.organization_id,
    role: eventContext.activeEvent?.role ?? profile.role,
    fullName: profile.full_name,
    phone: profile.phone,
    memberships: resolvedMemberships
  };
}

export async function requireAuth(): Promise<AuthenticatedProfile> {
  const profile = await getCurrentProfile();

  if (!profile) {
    redirect("/login");
  }

  return profile;
}

export async function requireRole(
  allowedRoles: readonly AppRole[]
): Promise<AuthenticatedProfile> {
  const profile = await requireAuth();

  if (!profile.activeEvent) {
    redirect("/select-event");
  }

  if (!allowedRoles.includes(profile.role)) {
    redirect(dashboardPathForEventRole(profile.role));
  }

  return profile;
}
