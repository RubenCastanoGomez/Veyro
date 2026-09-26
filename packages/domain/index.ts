export type AppRole = "client" | "driver" | "coordinator";

export const LEGAL_DOCUMENT_VERSIONS = {
  cookies: "2026-09-26",
  driverLocationNotice: "2026-09-26",
  legalNotice: "2026-09-26",
  privacy: "2026-09-26",
  terms: "2026-09-26"
} as const;

export type LegalDocumentType =
  "cookies" | "driver_location_notice" | "legal_notice" | "privacy" | "terms";

export type LegalAcceptanceAction = "accepted" | "acknowledged";

export type EventMembershipStatus =
  "invited" | "active" | "disabled" | "revoked";

export type InvitationStatus = "pending" | "accepted" | "expired" | "revoked";

export type EmailDeliveryStatus =
  "pending" | "sent" | "failed" | "not_configured";

export type ClientDriverReadyNotificationStatus =
  "pending" | "sending" | "sent" | "failed" | "not_configured";

export type EventAccessLinkStatus = "active" | "expired" | "revoked";

export type LocationType =
  | "hotel"
  | "airport"
  | "venue"
  | "standby"
  | "restaurant"
  | "parking"
  | "other";

export type VehicleStatus =
  "available" | "assigned" | "in_service" | "maintenance" | "out_of_service";

export type DriverStatus =
  | "off_shift"
  | "available"
  | "standby"
  | "reserved"
  | "en_route_to_pickup"
  | "waiting"
  | "transporting"
  | "break"
  | "incident"
  | "offline";

export type DriverShiftStatus = "active" | "completed" | "cancelled";

export type TransferStatus =
  | "requested"
  | "assigning"
  | "assigned"
  | "confirmed"
  | "driver_en_route"
  | "driver_arrived"
  | "passenger_on_board"
  | "in_progress"
  | "completed"
  | "cancelled"
  | "rejected"
  | "needs_attention"
  | "no_show";

export type TransferPriority = "normal" | "high" | "vip" | "urgent";

export type FitsStandardVehicle = "yes" | "no" | "unsure";

export type StandbyMode =
  "general_availability" | "scheduled_pickup" | "shuttle_rotation";

export type AssignmentType = "automatic" | "chained" | "manual";

export type TransferEventType =
  | "transfer_created"
  | "assignment_started"
  | "driver_assigned"
  | "vehicle_assigned"
  | "driver_confirmed"
  | "driver_rejected"
  | "assignment_expired"
  | "driver_en_route"
  | "driver_arrived"
  | "passenger_on_board"
  | "transfer_completed"
  | "transfer_cancelled"
  | "transfer_rejected"
  | "transfer_note_updated"
  | "transfer_reassigned"
  | "assignment_failed"
  | "coordinator_intervention";

export type IncidentStatus = "open" | "under_review" | "resolved" | "dismissed";

export type DriverLocationFreshness = "fresh" | "stale" | "offline";

export type DriverOperationalActivity =
  | "off_shift"
  | "offline"
  | "incident"
  | "transporting"
  | "waiting_for_passenger"
  | "en_route_to_pickup"
  | "shuttle_rotation"
  | "standby"
  | "break"
  | "available";

export type DriverOperationalActivityInput = {
  hasActiveIncident: boolean;
  hasActiveShift: boolean;
  locationFreshness: DriverLocationFreshness;
  standbyMode: StandbyMode | null;
  status: DriverStatus;
  transferStatus: TransferStatus | null;
};

export const DRIVER_LOCATION_FRESH_SECONDS = 60;
export const DRIVER_LOCATION_OFFLINE_SECONDS = 5 * 60;

export function getDriverLocationFreshness(
  recordedAt: string | null,
  now = new Date()
): DriverLocationFreshness {
  if (!recordedAt) {
    return "offline";
  }

  const ageSeconds = Math.max(
    0,
    Math.floor((now.getTime() - new Date(recordedAt).getTime()) / 1000)
  );

  if (ageSeconds <= DRIVER_LOCATION_FRESH_SECONDS) {
    return "fresh";
  }

  return ageSeconds <= DRIVER_LOCATION_OFFLINE_SECONDS ? "stale" : "offline";
}

export function deriveDriverOperationalActivity({
  hasActiveIncident,
  hasActiveShift,
  locationFreshness,
  standbyMode,
  status,
  transferStatus
}: DriverOperationalActivityInput): DriverOperationalActivity {
  if (!hasActiveShift || status === "off_shift") return "off_shift";
  if (locationFreshness === "offline" || status === "offline") return "offline";
  if (hasActiveIncident || status === "incident") return "incident";

  if (
    transferStatus === "passenger_on_board" ||
    transferStatus === "in_progress" ||
    status === "transporting"
  ) {
    return "transporting";
  }

  if (transferStatus === "driver_arrived" || status === "waiting") {
    return "waiting_for_passenger";
  }

  if (transferStatus === "driver_en_route" || status === "en_route_to_pickup") {
    return "en_route_to_pickup";
  }

  if (status === "break") return "break";
  if (standbyMode === "shuttle_rotation") return "shuttle_rotation";
  if (status === "standby" || standbyMode === "scheduled_pickup") {
    return "standby";
  }

  return "available";
}

export type Profile = {
  id: string;
  organizationId: string | null;
  role: AppRole;
  fullName: string | null;
  phone: string | null;
};

export type EventMembership = {
  eventId: string;
  role: AppRole;
  status?: EventMembershipStatus;
};

export type ActiveEventSummary = {
  endsAt: string | null;
  id: string;
  name: string;
  organizationId: string;
  organizationName: string | null;
  role: AppRole;
  startsAt: string | null;
  status: "draft" | "active" | "completed" | "archived";
  timezone: string;
};

export type AuthenticatedProfile = Profile & {
  activeEvent: ActiveEventSummary | null;
  availableEvents: ActiveEventSummary[];
  memberships: EventMembership[];
};
