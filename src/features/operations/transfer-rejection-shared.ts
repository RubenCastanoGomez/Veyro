import type { TransferStatus } from "@/types/domain";

export const transferRejectionReasons = [
  "no_available_driver",
  "no_vehicle_capacity",
  "cannot_reach_pickup_in_time",
  "invalid_route_details",
  "operational_conflict",
  "other"
] as const;

export type TransferRejectionReason = (typeof transferRejectionReasons)[number];

export function isTransferRejectable(status: TransferStatus) {
  return status === "needs_attention";
}

export function transferRejectionReasonKey(reason: TransferRejectionReason) {
  return `transfer.rejectionReasons.${reason}`;
}
