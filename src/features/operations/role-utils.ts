import type { AppRole, EventMembership } from "@/types/domain";

const roleRank: Record<AppRole, number> = {
  client: 1,
  driver: 2,
  coordinator: 3
};

export function resolveEffectiveRole(
  profileRole: AppRole,
  memberships: EventMembership[]
): AppRole {
  return memberships.reduce<AppRole>((currentRole, membership) => {
    return roleRank[membership.role] > roleRank[currentRole]
      ? membership.role
      : currentRole;
  }, profileRole);
}
