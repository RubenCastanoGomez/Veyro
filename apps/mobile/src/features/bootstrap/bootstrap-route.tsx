import { router, useFocusEffect } from "expo-router";
import { useCallback, useEffect } from "react";

import type { AppRole } from "@veyro/domain";

import { hasRequiredSupabaseConfiguration } from "@mobile/config";
import { useAuth } from "@mobile/features/auth";
import { useActiveEvent } from "@mobile/features/event-context";
import { useMobileI18n } from "@mobile/features/i18n";
import { useNetwork } from "@mobile/features/network";
import { useUpgradeStatus } from "@mobile/features/upgrade";
import { secureLogger } from "@mobile/services/secure-logger";

import { BootstrapScreen } from "./bootstrap-screen";
import { resolveBootstrapState } from "./bootstrap-decision";

const roleRoutes = {
  client: "/(client)/home",
  coordinator: "/(coordinator)/overview",
  driver: "/(driver)/home"
} as const;

type BootstrapDestination =
  | "/(auth)/login"
  | "/offline"
  | "/select-event"
  | "/unauthorized"
  | "/upgrade-required"
  | (typeof roleRoutes)[AppRole];

export function resolveBootstrapDestination(
  state: ReturnType<typeof resolveBootstrapState>,
  role: AppRole | null
): BootstrapDestination | null {
  if (state === "unauthenticated") {
    return "/(auth)/login";
  }

  if (state === "selecting_event") {
    return "/select-event";
  }

  if (state === "offline") {
    return "/offline";
  }

  if (state === "unauthorized") {
    return "/unauthorized";
  }

  if (state === "upgrade_required") {
    return "/upgrade-required";
  }

  if (state === "ready" && role) {
    return roleRoutes[role];
  }

  return null;
}

export function BootstrapRoute() {
  const auth = useAuth();
  const event = useActiveEvent();
  const network = useNetwork();
  const upgrade = useUpgradeStatus();
  const { text } = useMobileI18n();
  const state = resolveBootstrapState({
    authStatus: auth.status,
    eventStatus: event.status,
    hasConfiguration: hasRequiredSupabaseConfiguration,
    networkStatus: network.status,
    role: event.membership?.role ?? null,
    upgradeStatus: upgrade.status
  });

  const role = event.membership?.role ?? null;
  const destination = resolveBootstrapDestination(state, role);

  useEffect(() => {
    if (state !== "error") return;
    secureLogger.event("bootstrap_state_error", {
      authError: auth.errorCode,
      authStatus: auth.status,
      eventError: event.errorCode,
      eventStatus: event.status,
      networkStatus: network.status,
      role,
      upgradeStatus: upgrade.status
    });
  }, [
    auth.errorCode,
    auth.status,
    event.errorCode,
    event.status,
    network.status,
    role,
    state,
    upgrade.status
  ]);

  useFocusEffect(
    useCallback(() => {
      if (destination) {
        router.replace(destination);
      }
    }, [destination])
  );

  return (
    <BootstrapScreen
      description={text(`bootstrap.states.${state}`)}
      onRetry={() => {
        void auth.refreshSession().then(() => event.refreshMemberships());
      }}
      retryLabel={text("common.retry")}
      showRetry={state === "error"}
      title={text("bootstrap.title")}
    />
  );
}
