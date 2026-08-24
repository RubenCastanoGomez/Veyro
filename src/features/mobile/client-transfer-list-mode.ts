import type { TransferStatus } from "@veyro/domain";

export type ClientTransferListMode = "active" | "history" | "upcoming";

export const mobileClientActiveStatuses = [
  "requested",
  "assigning",
  "assigned",
  "confirmed",
  "driver_en_route",
  "driver_arrived",
  "passenger_on_board",
  "in_progress",
  "needs_attention"
] as const satisfies readonly TransferStatus[];

const historyStatuses = [
  "completed",
  "cancelled",
  "rejected",
  "no_show"
] as const satisfies readonly TransferStatus[];

export function getClientTransferListFilter(
  mode: ClientTransferListMode,
  now = new Date()
) {
  if (mode === "history") {
    return { pickupBoundary: null, statuses: historyStatuses };
  }
  return {
    pickupBoundary: {
      operator: mode === "active" ? ("lt" as const) : ("gte" as const),
      value: now.toISOString()
    },
    statuses: mobileClientActiveStatuses
  };
}
