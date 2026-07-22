import type { TransferStatus } from "@/types/domain";

export { TRANSFER_NOTES_MAX_LENGTH } from "@veyro/validation/operations";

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
