import type {
  AssignmentConfig,
  AssignmentDriver,
  AssignmentScore,
  AssignmentTransfer,
  PlannedTransfer
} from "./types";

export function getPickupBufferMinutes(
  transfer: Pick<AssignmentTransfer, "isFlightRelated">,
  config: AssignmentConfig
): number {
  return transfer.isFlightRelated
    ? config.airportPickupBufferMinutes
    : config.pickupBufferMinutes;
}

export function calculateWorkloadPenalty(
  driver: AssignmentDriver,
  plannedTransfers: PlannedTransfer[]
): number {
  return (
    plannedTransfers.filter(
      (transfer) => transfer.assignedDriverId === driver.id
    ).length * 2
  );
}

export function calculateCandidateScore({
  config,
  driver,
  emptyTravelMinutes,
  hasActiveTransfer,
  hasFutureTransfer,
  isFlightRelated,
  locationPenalty,
  marginBeforeNextMinutes,
  marginBeforePickupMinutes,
  plannedTransfers,
  waitingMinutes
}: {
  config: AssignmentConfig;
  driver: AssignmentDriver;
  emptyTravelMinutes: number;
  hasActiveTransfer: boolean;
  hasFutureTransfer: boolean;
  isFlightRelated: boolean;
  locationPenalty: number;
  marginBeforeNextMinutes: number | null;
  marginBeforePickupMinutes: number;
  plannedTransfers: PlannedTransfer[];
  waitingMinutes: number;
}): AssignmentScore {
  const workload = calculateWorkloadPenalty(driver, plannedTransfers);
  const time = Number(
    (emptyTravelMinutes * 1.5 + Math.min(waitingMinutes, 30) * 0.1).toFixed(2)
  );
  const risk =
    locationPenalty +
    (hasActiveTransfer ? config.activeTransferPenalty : 0) +
    (marginBeforePickupMinutes <= config.tightScheduleThresholdMinutes
      ? config.tightPickupPenalty
      : 0) +
    (hasFutureTransfer &&
    marginBeforeNextMinutes !== null &&
    marginBeforeNextMinutes <= config.tightScheduleThresholdMinutes
      ? config.tightFuturePenalty
      : 0) +
    (isFlightRelated ? config.airportRiskPenalty : 0);
  const viability = 0;

  return {
    risk,
    time,
    total: Number((viability + time + risk + workload).toFixed(2)),
    viability,
    workload
  };
}
