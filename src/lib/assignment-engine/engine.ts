import { defaultAssignmentConfig } from "./config";
import { estimateTravelMinutes } from "./distance";
import { calculateCandidateCost, getSafetyMarginMinutes } from "./scoring";
import type {
  AssignmentCandidate,
  AssignmentConfig,
  AssignmentDriver,
  AssignmentResult,
  AssignmentTransfer,
  AssignmentVehicle,
  PlannedTransfer,
  RejectedCandidate
} from "./types";

function isImmediateTransfer(transfer: AssignmentTransfer, now: Date): boolean {
  return transfer.requestedPickupAt.getTime() - now.getTime() <= 15 * 60 * 1000;
}

function isDriverInShift(driver: AssignmentDriver, at: Date): boolean {
  const started =
    !driver.shiftStartedAt || driver.shiftStartedAt.getTime() <= at.getTime();
  const notEnded =
    !driver.shiftEndsAt || driver.shiftEndsAt.getTime() >= at.getTime();

  return started && notEnded && driver.status !== "off_shift";
}

function isDriverOperational(driver: AssignmentDriver): boolean {
  return ["available", "standby", "reserved"].includes(driver.status);
}

function hasRecentLocation(
  driver: AssignmentDriver,
  now: Date,
  config: AssignmentConfig
): boolean {
  if (!driver.lastLocation || !driver.lastLocationUpdatedAt) {
    return false;
  }

  const ageMinutes =
    (now.getTime() - driver.lastLocationUpdatedAt.getTime()) / 60000;

  return ageMinutes <= config.locationFreshnessMinutes;
}

function findVehicle(
  driver: AssignmentDriver,
  vehicles: AssignmentVehicle[]
): AssignmentVehicle | null {
  if (!driver.assignedVehicleId) {
    return null;
  }

  return (
    vehicles.find((vehicle) => vehicle.id === driver.assignedVehicleId) ?? null
  );
}

export function getRequiredVehicleCapacity(
  transfer: Pick<
    AssignmentTransfer,
    "luggageCount" | "passengerCount" | "requiresCapacityReview"
  >
): number {
  const luggageCount = transfer.luggageCount ?? 0;

  if (!transfer.requiresCapacityReview) {
    return transfer.passengerCount;
  }

  return Math.max(
    transfer.passengerCount,
    transfer.passengerCount + luggageCount,
    6
  );
}

function getCapacityRejectionReason(
  transfer: AssignmentTransfer,
  vehicle: AssignmentVehicle
): RejectedCandidate["reason"] | null {
  if (vehicle.capacity >= getRequiredVehicleCapacity(transfer)) {
    return null;
  }

  return transfer.requiresCapacityReview
    ? "capacity_review_required"
    : "vehicle_capacity";
}

function findPreviousTransfer(
  driver: AssignmentDriver,
  transfer: AssignmentTransfer,
  plannedTransfers: PlannedTransfer[],
  config: AssignmentConfig
): PlannedTransfer | null {
  const safetyMarginMinutes = getSafetyMarginMinutes(transfer, config);

  return (
    plannedTransfers
      .filter(
        (plannedTransfer) =>
          plannedTransfer.assignedDriverId === driver.id &&
          plannedTransfer.estimatedArrivalAt.getTime() <=
            transfer.requestedPickupAt.getTime()
      )
      .sort(
        (left, right) =>
          right.estimatedArrivalAt.getTime() - left.estimatedArrivalAt.getTime()
      )
      .find((plannedTransfer) => {
        const travelMinutes = estimateTravelMinutes(
          plannedTransfer.destination,
          transfer.origin,
          config.averageKph
        );
        const readyAt = new Date(
          plannedTransfer.estimatedArrivalAt.getTime() +
            (travelMinutes + safetyMarginMinutes) * 60 * 1000
        );
        const waitMinutes =
          (transfer.requestedPickupAt.getTime() - readyAt.getTime()) / 60000;

        return waitMinutes >= 0 && waitMinutes <= config.maxWaitMinutes;
      }) ?? null
  );
}

function hasScheduleConflict(
  driver: AssignmentDriver,
  transfer: AssignmentTransfer,
  plannedTransfers: PlannedTransfer[],
  config: AssignmentConfig
): boolean {
  const safetyMarginMs = getSafetyMarginMinutes(transfer, config) * 60 * 1000;
  const pickupTime = transfer.requestedPickupAt.getTime();

  return plannedTransfers.some((plannedTransfer) => {
    if (plannedTransfer.assignedDriverId !== driver.id) {
      return false;
    }

    const blockedUntil =
      plannedTransfer.estimatedArrivalAt.getTime() + safetyMarginMs;
    const alreadyFinishedWithMargin = blockedUntil <= pickupTime;

    return !alreadyFinishedWithMargin;
  });
}

function reject(
  rejected: RejectedCandidate[],
  driver: AssignmentDriver,
  reason: RejectedCandidate["reason"]
) {
  rejected.push({ driverId: driver.id, reason });
}

export function selectBestAssignment({
  config = defaultAssignmentConfig,
  drivers,
  now = new Date(),
  plannedTransfers = [],
  transfer,
  vehicles
}: {
  config?: AssignmentConfig;
  drivers: AssignmentDriver[];
  now?: Date;
  plannedTransfers?: PlannedTransfer[];
  transfer: AssignmentTransfer;
  vehicles: AssignmentVehicle[];
}): AssignmentResult {
  const rejected: RejectedCandidate[] = [];
  const candidates: AssignmentCandidate[] = [];
  const immediate = isImmediateTransfer(transfer, now);

  for (const driver of drivers) {
    if (!isDriverInShift(driver, transfer.requestedPickupAt)) {
      reject(rejected, driver, "driver_off_shift");
      continue;
    }

    if (!isDriverOperational(driver)) {
      reject(rejected, driver, "driver_unavailable");
      continue;
    }

    if (driver.activeIncidentId) {
      reject(rejected, driver, "driver_incident");
      continue;
    }

    const vehicle = findVehicle(driver, vehicles);

    if (!vehicle) {
      reject(rejected, driver, "driver_without_vehicle");
      continue;
    }

    if (
      vehicle.status === "maintenance" ||
      vehicle.status === "out_of_service"
    ) {
      reject(rejected, driver, "vehicle_unavailable");
      continue;
    }

    const capacityRejectionReason = getCapacityRejectionReason(
      transfer,
      vehicle
    );

    if (capacityRejectionReason) {
      reject(rejected, driver, capacityRejectionReason);
      continue;
    }

    if (!driver.lastLocation) {
      reject(rejected, driver, "driver_location_missing");
      continue;
    }

    if (!hasRecentLocation(driver, now, config)) {
      reject(rejected, driver, "driver_location_stale");
      continue;
    }

    const previousTransfer = immediate
      ? null
      : findPreviousTransfer(driver, transfer, plannedTransfers, config);
    const originPoint = previousTransfer?.destination ?? driver.lastLocation;
    const emptyTravelMinutes = estimateTravelMinutes(
      originPoint,
      transfer.origin,
      config.averageKph
    );
    const arrivalAtPickup = new Date(
      (previousTransfer?.estimatedArrivalAt.getTime() ?? now.getTime()) +
        emptyTravelMinutes * 60 * 1000
    );
    const waitingMinutes = Math.max(
      0,
      Math.ceil(
        (transfer.requestedPickupAt.getTime() - arrivalAtPickup.getTime()) /
          60000
      )
    );

    if (immediate && emptyTravelMinutes > config.immediatePickupWindowMinutes) {
      reject(rejected, driver, "arrival_too_late");
      continue;
    }

    if (
      !previousTransfer &&
      hasScheduleConflict(driver, transfer, plannedTransfers, config)
    ) {
      reject(rejected, driver, "schedule_conflict");
      continue;
    }

    const safetyMarginMinutes = getSafetyMarginMinutes(transfer, config);
    const latestSafeArrival = new Date(
      transfer.requestedPickupAt.getTime() - safetyMarginMinutes * 60 * 1000
    );

    if (!immediate && arrivalAtPickup.getTime() > latestSafeArrival.getTime()) {
      reject(rejected, driver, "arrival_too_late");
      continue;
    }

    candidates.push({
      arrivalAtPickup,
      cost: calculateCandidateCost({
        arrivalAtPickup,
        config,
        driver,
        emptyTravelMinutes,
        plannedTransfers,
        transfer,
        waitingMinutes
      }),
      driver,
      emptyTravelMinutes,
      isChained: Boolean(previousTransfer),
      previousTransfer,
      vehicle,
      waitingMinutes
    });
  }

  candidates.sort((left, right) => left.cost - right.cost);

  const bestCandidate = candidates[0];

  if (bestCandidate) {
    return {
      bestCandidate,
      candidates,
      rejected,
      status: "assigned"
    };
  }

  return {
    alternatives: [],
    candidates,
    failureReason:
      rejected.length > 0
        ? (rejected[0]?.reason ?? "No compatible candidate")
        : "No drivers available",
    rejected,
    status: "needs_attention"
  };
}
