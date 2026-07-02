import type { FitsStandardVehicle } from "@/types/domain";

export function requiresTransferCapacityReview({
  fitsStandardVehicle,
  luggageCount,
  passengerCount
}: {
  fitsStandardVehicle: FitsStandardVehicle;
  luggageCount: number;
  passengerCount: number;
}): boolean {
  return (
    fitsStandardVehicle !== "yes" ||
    luggageCount > Math.max(4, passengerCount * 2)
  );
}
