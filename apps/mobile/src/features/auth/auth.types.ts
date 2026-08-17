import type { Session, User } from "@supabase/supabase-js";
import type { SignInInput, UpdatePasswordInput } from "@veyro/validation";

export type AuthStatus =
  "authenticated" | "error" | "initializing" | "refreshing" | "unauthenticated";

export type AuthErrorCode =
  | "invalid_credentials"
  | "missing_configuration"
  | "network_unavailable"
  | "rate_limited"
  | "session_expired"
  | "unexpected";

export type AuthResult = { ok: true } | { code: AuthErrorCode; ok: false };

export type RecoveryLinkStatus = "idle" | "invalid" | "processing" | "ready";

export type AuthContextValue = {
  cancelRecovery: () => Promise<void>;
  errorCode: AuthErrorCode | null;
  recoveryLinkStatus: RecoveryLinkStatus;
  refreshSession: () => Promise<AuthResult>;
  requestPasswordReset: (email: string) => Promise<AuthResult>;
  session: Session | null;
  signIn: (input: SignInInput) => Promise<AuthResult>;
  signOut: () => Promise<void>;
  status: AuthStatus;
  updateRecoveredPassword: (input: UpdatePasswordInput) => Promise<AuthResult>;
  user: User | null;
};
