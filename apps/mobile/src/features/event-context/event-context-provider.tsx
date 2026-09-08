import { useQueryClient } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  createContext,
  type PropsWithChildren,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState
} from "react";

import type { MobileEventMembership } from "@veyro/api-contracts";
import type { Database } from "@veyro/database-types";

import { useAuth } from "@mobile/features/auth/auth-provider";
import { useMobileI18n } from "@mobile/features/i18n";
import { useNetwork } from "@mobile/features/network";
import { secureLogger } from "@mobile/services/secure-logger";
import { getSupabaseClient } from "@mobile/services/supabase";

import { activeEventPreference } from "./active-event-preference";
import {
  EventContextServiceError,
  fetchMobileMemberships,
  fetchMobileProfile,
  resolveInitialMembership
} from "./event-context.service";
import type {
  EventContextErrorCode,
  EventContextResult,
  EventContextStatus,
  EventContextValue
} from "./event-context.types";

const EventContext = createContext<EventContextValue | null>(null);

type EventProviderProps = PropsWithChildren<{
  client?: SupabaseClient<Database>;
}>;

function asContextError(error: unknown): EventContextErrorCode {
  return error instanceof EventContextServiceError ? error.code : "unexpected";
}

export function EventProvider({ children, client }: EventProviderProps) {
  const { status: authStatus, user } = useAuth();
  const { setProfileLocale } = useMobileI18n();
  const { status: networkStatus } = useNetwork();
  const queryClient = useQueryClient();
  const clientRef = useRef(client ?? null);
  const requestIdRef = useRef(0);
  const lastUserIdRef = useRef<string | null>(null);
  const [profile, setProfile] = useState<EventContextValue["profile"]>(null);
  const [availableMemberships, setAvailableMemberships] = useState<
    MobileEventMembership[]
  >([]);
  const [membership, setMembership] = useState<MobileEventMembership | null>(
    null
  );
  const [status, setStatus] = useState<EventContextStatus>("idle");
  const [errorCode, setErrorCode] = useState<EventContextErrorCode | null>(
    null
  );

  const resolveClient = useCallback(() => {
    if (!clientRef.current) {
      clientRef.current = getSupabaseClient();
    }

    return clientRef.current;
  }, []);

  const resetContext = useCallback(() => {
    requestIdRef.current += 1;
    setProfile(null);
    setProfileLocale(null);
    setAvailableMemberships([]);
    setMembership(null);
    setErrorCode(null);
    setStatus("idle");
  }, [setProfileLocale]);

  const loadContext = useCallback(async (): Promise<EventContextResult> => {
    if (!user) {
      resetContext();
      return { code: "access_denied", ok: false };
    }

    if (networkStatus !== "online") {
      setStatus(networkStatus === "offline" ? "offline" : "idle");
      return { code: "network_unavailable", ok: false };
    }

    const requestId = ++requestIdRef.current;
    const supabase = resolveClient();

    try {
      setErrorCode(null);
      setStatus("loading_profile");
      const nextProfile = await queryClient.fetchQuery({
        queryFn: () => fetchMobileProfile(supabase, user.id),
        queryKey: ["mobile", "profile", user.id],
        staleTime: 0
      });

      if (requestId !== requestIdRef.current) {
        return { code: "unexpected", ok: false };
      }

      setProfile(nextProfile);
      setProfileLocale(nextProfile.preferredLanguage);
      setStatus("loading_memberships");
      const nextMemberships = await queryClient.fetchQuery({
        queryFn: () => fetchMobileMemberships(supabase, user.id),
        queryKey: ["mobile", "memberships", user.id],
        staleTime: 0
      });

      if (requestId !== requestIdRef.current) {
        return { code: "unexpected", ok: false };
      }

      setAvailableMemberships(nextMemberships);

      if (nextMemberships.length === 0) {
        setMembership(null);
        setStatus("unauthorized");
        setErrorCode("membership_not_found");
        return { code: "membership_not_found", ok: false };
      }

      const persistedEventId = await activeEventPreference
        .get(user.id)
        .catch(() => null);
      const nextMembership = resolveInitialMembership(
        nextMemberships,
        persistedEventId
      );

      if (!nextMembership) {
        if (persistedEventId) {
          await activeEventPreference.clear(user.id).catch(() => {});
        }
        setMembership(null);
        setStatus("selecting_event");
        return { ok: true };
      }

      setMembership(nextMembership);
      await activeEventPreference
        .set(user.id, nextMembership.eventId)
        .catch(() => {});
      setStatus("ready");
      return { ok: true };
    } catch (error) {
      if (requestId !== requestIdRef.current) {
        return { code: "unexpected", ok: false };
      }
      const code = asContextError(error);
      secureLogger.event("bootstrap_failed", { code });
      setErrorCode(code);
      setStatus(code === "profile_not_found" ? "unauthorized" : "error");
      return { code, ok: false };
    }
  }, [
    networkStatus,
    queryClient,
    resetContext,
    resolveClient,
    setProfileLocale,
    user
  ]);

  useEffect(() => {
    if (!user || authStatus === "unauthenticated") {
      const previousUserId = lastUserIdRef.current;
      if (previousUserId) {
        void activeEventPreference.clear(previousUserId).catch(() => {});
      }
      lastUserIdRef.current = null;
      queueMicrotask(resetContext);
      return;
    }

    if (authStatus === "authenticated") {
      lastUserIdRef.current = user.id;
      queueMicrotask(() => {
        void loadContext();
      });
    }
  }, [authStatus, loadContext, resetContext, user]);

  const selectEvent = useCallback(
    async (eventId: string): Promise<EventContextResult> => {
      if (!user) {
        return { code: "access_denied", ok: false };
      }

      const selected = availableMemberships.find(
        (item) => item.eventId === eventId && item.status === "active"
      );

      if (!selected) {
        setErrorCode("membership_not_found");
        return { code: "membership_not_found", ok: false };
      }

      setMembership(selected);
      setErrorCode(null);
      setStatus("ready");
      await activeEventPreference.set(user.id, eventId);
      await queryClient.invalidateQueries({
        queryKey: ["mobile", "event-scoped"]
      });
      return { ok: true };
    },
    [availableMemberships, queryClient, user]
  );

  const clearEvent = useCallback(async () => {
    setMembership(null);
    setStatus(
      availableMemberships.length > 0 ? "selecting_event" : "unauthorized"
    );

    if (user) {
      await activeEventPreference.clear(user.id).catch(() => {});
    }

    await queryClient.cancelQueries({
      queryKey: ["mobile", "event-scoped"]
    });
    queryClient.removeQueries({ queryKey: ["mobile", "event-scoped"] });
  }, [availableMemberships.length, queryClient, user]);

  const value = useMemo<EventContextValue>(
    () => ({
      availableMemberships,
      clearEvent,
      errorCode,
      membership,
      profile,
      refreshMemberships: loadContext,
      selectEvent,
      status
    }),
    [
      availableMemberships,
      clearEvent,
      errorCode,
      loadContext,
      membership,
      profile,
      selectEvent,
      status
    ]
  );

  return (
    <EventContext.Provider value={value}>{children}</EventContext.Provider>
  );
}

export function useActiveEvent() {
  const context = useContext(EventContext);

  if (!context) {
    throw new Error("useActiveEvent must be used inside EventProvider");
  }

  return context;
}
