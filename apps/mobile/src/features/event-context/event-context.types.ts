import type {
  MobileEventMembership,
  MobileUserProfile
} from "@veyro/api-contracts";

export type EventContextStatus =
  | "error"
  | "idle"
  | "loading_memberships"
  | "loading_profile"
  | "offline"
  | "ready"
  | "selecting_event"
  | "unauthorized";

export type EventContextErrorCode =
  | "access_denied"
  | "membership_not_found"
  | "network_unavailable"
  | "profile_not_found"
  | "unexpected";

export type EventContextResult =
  { ok: true } | { code: EventContextErrorCode; ok: false };

export type EventContextValue = {
  availableMemberships: MobileEventMembership[];
  clearEvent: () => Promise<void>;
  errorCode: EventContextErrorCode | null;
  membership: MobileEventMembership | null;
  profile: MobileUserProfile | null;
  refreshMemberships: () => Promise<EventContextResult>;
  selectEvent: (eventId: string) => Promise<EventContextResult>;
  status: EventContextStatus;
};
