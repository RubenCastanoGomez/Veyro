import { Redirect } from "expo-router";
import type { PropsWithChildren } from "react";

import type { AppRole } from "@veyro/domain";

import { useAuth } from "@mobile/features/auth";
import { useActiveEvent } from "@mobile/features/event-context";

type RoleGuardProps = PropsWithChildren<{
  role: AppRole;
}>;

type RoleAccessInput = {
  authStatus: ReturnType<typeof useAuth>["status"];
  eventStatus: ReturnType<typeof useActiveEvent>["status"];
  selectedRole: AppRole | null;
  targetRole: AppRole;
};

export type RoleAccessDecision =
  "allow" | "bootstrap" | "login" | "offline" | "select_event" | "unauthorized";

export function resolveRoleAccess({
  authStatus,
  eventStatus,
  selectedRole,
  targetRole
}: RoleAccessInput): RoleAccessDecision {
  if (
    authStatus === "initializing" ||
    authStatus === "refreshing" ||
    eventStatus === "idle" ||
    eventStatus === "loading_profile" ||
    eventStatus === "loading_memberships"
  ) {
    return "bootstrap";
  }

  if (authStatus !== "authenticated") {
    return "login";
  }

  if (eventStatus === "offline") {
    return "offline";
  }

  if (eventStatus === "selecting_event" || !selectedRole) {
    return "select_event";
  }

  if (eventStatus !== "ready" || selectedRole !== targetRole) {
    return "unauthorized";
  }

  return "allow";
}

export function RoleGuard({ children, role }: RoleGuardProps) {
  const auth = useAuth();
  const event = useActiveEvent();
  const decision = resolveRoleAccess({
    authStatus: auth.status,
    eventStatus: event.status,
    selectedRole: event.membership?.role ?? null,
    targetRole: role
  });

  if (decision === "bootstrap") {
    return <Redirect href="/bootstrap" />;
  }

  if (decision === "login") {
    return <Redirect href="/(auth)/login" />;
  }

  if (decision === "offline") {
    return <Redirect href="/offline" />;
  }

  if (decision === "select_event") {
    return <Redirect href="/select-event" />;
  }

  if (decision === "unauthorized") {
    return <Redirect href="/unauthorized" />;
  }

  return children;
}
