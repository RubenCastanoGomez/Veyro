export type AppRole = "client" | "driver" | "coordinator";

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
