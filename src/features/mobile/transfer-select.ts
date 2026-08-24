import type { TransferRow } from "@/features/operations/types";

export const mobileTransferColumns =
  "id,event_id,client_id,passenger_reference,origin_location_id,destination_location_id,requested_pickup_at,passenger_count,luggage_count,requires_capacity_review,is_flight_related,flight_number,airline,flight_scheduled_arrival,flight_terminal,flight_origin,status,assigned_driver_id,assigned_vehicle_id,estimated_pickup_at,notes,rejection_reason,driver_arrived_at,updated_at" as const;

export type MobileTransferRow = Pick<
  TransferRow,
  | "airline"
  | "assigned_driver_id"
  | "assigned_vehicle_id"
  | "client_id"
  | "destination_location_id"
  | "driver_arrived_at"
  | "estimated_pickup_at"
  | "event_id"
  | "flight_number"
  | "flight_origin"
  | "flight_scheduled_arrival"
  | "flight_terminal"
  | "id"
  | "is_flight_related"
  | "luggage_count"
  | "notes"
  | "origin_location_id"
  | "passenger_count"
  | "passenger_reference"
  | "rejection_reason"
  | "requested_pickup_at"
  | "requires_capacity_review"
  | "status"
  | "updated_at"
>;
