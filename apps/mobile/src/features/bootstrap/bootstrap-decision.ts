import type { AppRole } from "@veyro/domain";

import type { AuthStatus } from "@mobile/features/auth";
import type { EventContextStatus } from "@mobile/features/event-context";
import type { NetworkStatus } from "@mobile/features/network";

export type BootstrapState =
  | "error"
  | "initializing"
  | "loading_memberships"
  | "loading_profile"
  | "missing_configuration"
  | "offline"
  | "ready"
  | "selecting_event"
  | "unauthenticated"
  | "unauthorized"
  | "upgrade_required";

type BootstrapInput = {
  authStatus: AuthStatus;
  eventStatus: EventContextStatus;
  hasConfiguration: boolean;
  networkStatus: NetworkStatus;
  role: AppRole | null;
  upgradeRequired: boolean;
};

export function resolveBootstrapState({
  authStatus,
  eventStatus,
  hasConfiguration,
  networkStatus,
  role,
  upgradeRequired
}: BootstrapInput): BootstrapState {
  if (!hasConfiguration) {
    return "missing_configuration";
  }

  if (upgradeRequired) {
    return "upgrade_required";
  }

  if (authStatus === "initializing" || authStatus === "refreshing") {
    return "initializing";
  }

  if (authStatus === "unauthenticated") {
    return "unauthenticated";
  }

  if (networkStatus === "offline" || eventStatus === "offline") {
    return "offline";
  }

  if (authStatus === "error") {
    return "error";
  }

  if (eventStatus === "loading_profile" || eventStatus === "idle") {
    return "loading_profile";
  }

  if (eventStatus === "loading_memberships") {
    return "loading_memberships";
  }

  if (eventStatus === "selecting_event") {
    return "selecting_event";
  }

  if (eventStatus === "unauthorized") {
    return "unauthorized";
  }

  if (eventStatus === "ready" && role) {
    return "ready";
  }

  return "error";
}
