import type { Database } from "@/types/database";

export type OrganizationRow =
  Database["public"]["Tables"]["organizations"]["Row"];
export type EventRow = Database["public"]["Tables"]["events"]["Row"];
export type LocationRow =
  Database["public"]["Tables"]["event_locations"]["Row"];
export type VehicleRow = Database["public"]["Tables"]["vehicles"]["Row"];
export type DriverRow = Database["public"]["Tables"]["drivers"]["Row"];
export type DriverShiftRow =
  Database["public"]["Tables"]["driver_shifts"]["Row"];
export type TransferRow = Database["public"]["Tables"]["transfers"]["Row"];
export type TransferEventRow =
  Database["public"]["Tables"]["transfer_events"]["Row"];
export type IncidentRow = Database["public"]["Tables"]["incidents"]["Row"];
export type EventInvitationRow = Omit<
  Database["public"]["Tables"]["event_invitations"]["Row"],
  "token_hash"
>;

export type ActionResult = {
  detail?: string;
  id?: string;
  message: string;
  status: "error" | "success";
};
