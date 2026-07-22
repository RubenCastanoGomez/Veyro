import type { TransferStatus } from "@/types/domain";

export const TRANSFER_NOTES_MAX_LENGTH = 2000;

const clientEditableStatuses = new Set<TransferStatus>([
  "requested",
  "assigning",
  "assigned",
  "confirmed",
  "needs_attention"
]);

export function canClientEditTransferNotes(status: TransferStatus) {
  return clientEditableStatuses.has(status);
}
