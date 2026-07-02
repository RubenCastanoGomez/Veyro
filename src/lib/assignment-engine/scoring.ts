import type {
  AssignmentConfig,
  AssignmentDriver,
  AssignmentTransfer,
  PlannedTransfer
} from "./types";

export function getSafetyMarginMinutes(
  transfer: AssignmentTransfer,
  config: AssignmentConfig
): number {
  const baseMargin =
    transfer.priority === "vip" || transfer.priority === "urgent"
      ? config.vipSafetyMarginMinutes
      : config.normalSafetyMarginMinutes;

  return transfer.isFlightRelated ? baseMargin + 10 : baseMargin;
}

export function calculateDelayRisk(
  arrivalAtPickup: Date,
  transfer: AssignmentTransfer,
  config: AssignmentConfig
): number {
  const safetyMarginMs = getSafetyMarginMinutes(transfer, config) * 60 * 1000;
  const latestSafeArrival = new Date(
    transfer.requestedPickupAt.getTime() - safetyMarginMs
  );

  if (arrivalAtPickup.getTime() <= latestSafeArrival.getTime()) {
    return 0;
  }

  const lateMinutes =
    (arrivalAtPickup.getTime() - latestSafeArrival.getTime()) / 60000;

  return Math.max(1, Math.ceil(lateMinutes / 5));
}

export function calculateWorkloadPenalty(
  driver: AssignmentDriver,
  plannedTransfers: PlannedTransfer[]
): number {
  const assignedCount = plannedTransfers.filter(
    (transfer) => transfer.assignedDriverId === driver.id
  ).length;

  return assignedCount * 3;
}

export function calculateCandidateCost({
  arrivalAtPickup,
  driver,
  emptyTravelMinutes,
  plannedTransfers,
  transfer,
  waitingMinutes,
  config
}: {
  arrivalAtPickup: Date;
  config: AssignmentConfig;
  driver: AssignmentDriver;
  emptyTravelMinutes: number;
  plannedTransfers: PlannedTransfer[];
  transfer: AssignmentTransfer;
  waitingMinutes: number;
}): number {
  const delayRisk = calculateDelayRisk(arrivalAtPickup, transfer, config);
  const workloadPenalty = calculateWorkloadPenalty(driver, plannedTransfers);

  return (
    emptyTravelMinutes * 2 + waitingMinutes + delayRisk * 10 + workloadPenalty
  );
}
