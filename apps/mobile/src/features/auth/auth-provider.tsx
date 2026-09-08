import { useQueryClient } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import * as Linking from "expo-linking";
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

import type { Database } from "@veyro/database-types";
import type { SignInInput, UpdatePasswordInput } from "@veyro/validation";

import { publicConfig } from "@mobile/config";
import { stopDriverTracking } from "@mobile/features/location/tracking";
import { useNetwork } from "@mobile/features/network";
import { disableMobilePushNotifications } from "@mobile/features/notifications/notifications";
import { secureLogger } from "@mobile/services/secure-logger";
import {
  getSupabaseClient,
  MOBILE_AUTH_STORAGE_KEY,
  subscribeToAuthLifecycle,
  SupabaseConfigurationError
} from "@mobile/services/supabase";
import {
  claimLegacyPrivateDatabase,
  purgePrivateDatabase,
  secureStorage,
  setPrivateCacheUser
} from "@mobile/storage";

import { applyRecoveryLink, parseRecoveryLink } from "./auth-deep-link";
import { mapAuthError } from "./auth.errors";
import type {
  AuthContextValue,
  AuthErrorCode,
  AuthResult,
  AuthStatus,
  RecoveryLinkStatus
} from "./auth.types";

const AuthContext = createContext<AuthContextValue | null>(null);
const PRIVATE_USER_STORAGE_KEY = "veyro-private-user-v1";

type AuthProviderProps = PropsWithChildren<{
  client?: SupabaseClient<Database>;
}>;

function recoveryRedirectUrl() {
  return Linking.createURL("/reset-password", {
    scheme: publicConfig.appScheme
  });
}

export function AuthProvider({ children, client }: AuthProviderProps) {
  const queryClient = useQueryClient();
  const { status: networkStatus } = useNetwork();
  const clientRef = useRef<SupabaseClient<Database> | null>(client ?? null);
  const activeUserIdRef = useRef<string | null>(null);
  const privateTransitionRef = useRef(Promise.resolve());
  const privateRevisionRef = useRef(0);
  const [session, setSession] = useState<AuthContextValue["session"]>(null);
  const [status, setStatus] = useState<AuthStatus>("initializing");
  const [errorCode, setErrorCode] = useState<AuthErrorCode | null>(null);
  const [recoveryLinkStatus, setRecoveryLinkStatus] =
    useState<RecoveryLinkStatus>("idle");

  const resolveClient = useCallback(() => {
    if (!clientRef.current) {
      clientRef.current = getSupabaseClient();
    }

    return clientRef.current;
  }, []);

  const clearPrivateState = useCallback(async () => {
    const revision = ++privateRevisionRef.current;
    setPrivateCacheUser(null);
    activeUserIdRef.current = null;
    setSession(null);
    setStatus("initializing");
    const cleanup = privateTransitionRef.current.then(async () => {
      await stopDriverTracking().catch(() => {});
      await queryClient.cancelQueries();
      queryClient.clear();
      await secureStorage.removeItem(MOBILE_AUTH_STORAGE_KEY).catch(() => {});
      await purgePrivateDatabase();
      await secureStorage.removeItem(PRIVATE_USER_STORAGE_KEY);
    });
    privateTransitionRef.current = cleanup.catch(() => {});
    try {
      await cleanup;
    } catch {
      if (revision === privateRevisionRef.current) setStatus("error");
      return;
    }
    if (revision !== privateRevisionRef.current) return;
    setErrorCode(null);
    setRecoveryLinkStatus("idle");
    setStatus("unauthenticated");
  }, [queryClient]);

  const preparePrivateUser = useCallback(
    async (userId: string) => {
      const revision = ++privateRevisionRef.current;
      const previousUserId = activeUserIdRef.current;
      const changingUser = previousUserId !== userId;
      if (changingUser) {
        setPrivateCacheUser(null);
        setSession(null);
        setStatus("initializing");
      }
      const prepare = privateTransitionRef.current.then(async () => {
        const storedUserId = await secureStorage.getItem(
          PRIVATE_USER_STORAGE_KEY
        );
        if (previousUserId && changingUser) {
          await stopDriverTracking().catch(() => {});
          await queryClient.cancelQueries();
          queryClient.clear();
          await purgePrivateDatabase();
        } else if (storedUserId === null) {
          await claimLegacyPrivateDatabase(userId);
        } else if (storedUserId !== userId) {
          await stopDriverTracking().catch(() => {});
          await queryClient.cancelQueries();
          queryClient.clear();
          await purgePrivateDatabase();
        }
        await secureStorage.setItem(PRIVATE_USER_STORAGE_KEY, userId);
      });
      privateTransitionRef.current = prepare.catch(() => {});
      await prepare;
      if (revision !== privateRevisionRef.current) return false;
      setPrivateCacheUser(userId);
      activeUserIdRef.current = userId;
      return true;
    },
    [queryClient]
  );

  const processRecoveryUrl = useCallback(
    async (url: string | null) => {
      if (!url) {
        return;
      }

      const payload = parseRecoveryLink(url, publicConfig.appScheme);

      if (!payload) {
        setRecoveryLinkStatus("invalid");
        return;
      }

      setRecoveryLinkStatus("processing");
      const applied = await applyRecoveryLink(resolveClient(), payload).catch(
        () => false
      );
      setRecoveryLinkStatus(applied ? "ready" : "invalid");
    },
    [resolveClient]
  );

  useEffect(() => {
    let mounted = true;
    let authEventRevision = 0;
    let unsubscribeLifecycle = () => {};

    try {
      const supabase = resolveClient();
      const {
        data: { subscription }
      } = supabase.auth.onAuthStateChange((event, nextSession) => {
        authEventRevision += 1;
        queueMicrotask(async () => {
          if (!mounted) {
            return;
          }

          secureLogger.event("auth_state_changed", { event });

          if (!nextSession) {
            void clearPrivateState();
            return;
          }

          try {
            if (!(await preparePrivateUser(nextSession.user.id)) || !mounted)
              return;
          } catch (error) {
            if (mounted) {
              secureLogger.event("private_state_prepare_failed", {
                errorName: error instanceof Error ? error.name : "unknown"
              });
              setErrorCode("unexpected");
              setStatus("error");
            }
            return;
          }

          setSession(nextSession);
          setErrorCode(null);
          setStatus(nextSession ? "authenticated" : "unauthenticated");

          if (event === "PASSWORD_RECOVERY") {
            setRecoveryLinkStatus("ready");
          }
        });
      });

      const initialAuthRevision = authEventRevision;
      void supabase.auth
        .getSession()
        .then(async ({ data, error }) => {
          if (!mounted || initialAuthRevision !== authEventRevision) {
            return;
          }

          if (error) {
            const code = mapAuthError(error);
            setErrorCode(code);
            setStatus(code === "session_expired" ? "unauthenticated" : "error");
            return;
          }

          if (data.session) {
            if (!(await preparePrivateUser(data.session.user.id)) || !mounted)
              return;
          } else {
            setPrivateCacheUser(null);
            activeUserIdRef.current = null;
          }
          setSession(data.session);
          setStatus(data.session ? "authenticated" : "unauthenticated");
        })
        .catch((error: unknown) => {
          if (mounted) {
            setErrorCode(mapAuthError(error));
            setStatus("error");
          }
        });

      unsubscribeLifecycle = subscribeToAuthLifecycle({
        onForeground: () => {
          if (networkStatus !== "online") {
            return;
          }

          void supabase.auth
            .refreshSession()
            .then(async ({ data, error }) => {
              if (!mounted) {
                return;
              }

              if (error) {
                const code = mapAuthError(error);
                setErrorCode(code);
                if (code === "session_expired") {
                  void clearPrivateState();
                }
                return;
              }

              if (data.session) {
                if (
                  !(await preparePrivateUser(data.session.user.id)) ||
                  !mounted
                )
                  return;
              }
              setSession(data.session);
              setStatus(data.session ? "authenticated" : "unauthenticated");
            })
            .catch((error: unknown) => {
              if (!mounted) {
                return;
              }

              const code = mapAuthError(error);
              setErrorCode(code);
              if (code === "session_expired") {
                void clearPrivateState();
              }
            });
        },
        startAutoRefresh: () => {
          if (networkStatus === "online") {
            supabase.auth.startAutoRefresh();
          }
        },
        stopAutoRefresh: () => supabase.auth.stopAutoRefresh()
      });

      void Linking.getInitialURL().then(processRecoveryUrl);
      const linkingSubscription = Linking.addEventListener("url", ({ url }) => {
        void processRecoveryUrl(url);
      });

      return () => {
        mounted = false;
        subscription.unsubscribe();
        linkingSubscription.remove();
        unsubscribeLifecycle();
      };
    } catch (error) {
      queueMicrotask(() => {
        setErrorCode(
          error instanceof SupabaseConfigurationError
            ? "missing_configuration"
            : "unexpected"
        );
        setStatus("error");
      });
    }

    return () => {
      mounted = false;
      unsubscribeLifecycle();
    };
  }, [
    clearPrivateState,
    networkStatus,
    preparePrivateUser,
    processRecoveryUrl,
    queryClient,
    resolveClient
  ]);

  const signIn = useCallback(
    async (input: SignInInput): Promise<AuthResult> => {
      setErrorCode(null);
      setStatus("refreshing");

      try {
        const { data, error } = await resolveClient().auth.signInWithPassword({
          email: input.email.trim(),
          password: input.password
        });

        if (error || !data.session) {
          const code = error ? mapAuthError(error) : "invalid_credentials";
          setErrorCode(code);
          setStatus("unauthenticated");
          return { code, ok: false };
        }

        if (!(await preparePrivateUser(data.session.user.id)))
          return { code: "unexpected", ok: false };
        setSession(data.session);
        setStatus("authenticated");
        return { ok: true };
      } catch (error) {
        const code = mapAuthError(error);
        setErrorCode(code);
        setStatus("unauthenticated");
        return { code, ok: false };
      }
    },
    [preparePrivateUser, resolveClient]
  );

  const requestPasswordReset = useCallback(
    async (email: string): Promise<AuthResult> => {
      try {
        const { error } = await resolveClient().auth.resetPasswordForEmail(
          email.trim(),
          { redirectTo: recoveryRedirectUrl() }
        );

        if (!error) {
          return { ok: true };
        }

        const code = mapAuthError(error);
        return code === "network_unavailable" || code === "rate_limited"
          ? { code, ok: false }
          : { ok: true };
      } catch (error) {
        const code = mapAuthError(error);
        return code === "network_unavailable"
          ? { code, ok: false }
          : { ok: true };
      }
    },
    [resolveClient]
  );

  const updateRecoveredPassword = useCallback(
    async (input: UpdatePasswordInput): Promise<AuthResult> => {
      if (recoveryLinkStatus !== "ready") {
        return { code: "session_expired", ok: false };
      }

      try {
        const { error } = await resolveClient().auth.updateUser({
          password: input.password
        });
        if (error) return { code: mapAuthError(error), ok: false };
        await resolveClient().auth.signOut({ scope: "local" });
        await clearPrivateState();
        return { ok: true };
      } catch (error) {
        return { code: mapAuthError(error), ok: false };
      }
    },
    [clearPrivateState, recoveryLinkStatus, resolveClient]
  );

  const cancelRecovery = useCallback(async () => {
    await resolveClient()
      .auth.signOut({ scope: "local" })
      .catch(() => {});
    await clearPrivateState();
  }, [clearPrivateState, resolveClient]);

  const refreshSession = useCallback(async (): Promise<AuthResult> => {
    setStatus("refreshing");

    try {
      const { data, error } = await resolveClient().auth.refreshSession();

      if (error || !data.session) {
        const code = error ? mapAuthError(error) : "session_expired";
        setErrorCode(code);
        await clearPrivateState();
        return { code, ok: false };
      }

      if (!(await preparePrivateUser(data.session.user.id)))
        return { code: "unexpected", ok: false };
      setSession(data.session);
      setErrorCode(null);
      setStatus("authenticated");
      return { ok: true };
    } catch (error) {
      const code = mapAuthError(error);
      setErrorCode(code);

      if (code === "session_expired") {
        await clearPrivateState();
      } else {
        setStatus("error");
      }

      return { code, ok: false };
    }
  }, [clearPrivateState, preparePrivateUser, resolveClient]);

  const signOut = useCallback(async () => {
    const supabase = clientRef.current;

    await Promise.allSettled([
      stopDriverTracking(),
      supabase ? disableMobilePushNotifications() : Promise.resolve()
    ]);

    if (supabase) {
      try {
        await supabase.auth.signOut();
      } catch {
        await supabase.auth.signOut({ scope: "local" }).catch(() => {});
      }
    }

    await clearPrivateState();
  }, [clearPrivateState]);

  const value = useMemo<AuthContextValue>(
    () => ({
      cancelRecovery,
      errorCode,
      recoveryLinkStatus,
      refreshSession,
      requestPasswordReset,
      session,
      signIn,
      signOut,
      status,
      updateRecoveredPassword,
      user: session?.user ?? null
    }),
    [
      cancelRecovery,
      errorCode,
      recoveryLinkStatus,
      refreshSession,
      requestPasswordReset,
      session,
      signIn,
      signOut,
      status,
      updateRecoveredPassword
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }

  return context;
}
