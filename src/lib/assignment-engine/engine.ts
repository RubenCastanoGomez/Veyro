import { defaultAssignmentConfig } from "./config";
import { createHaversineRoutingProvider, travelMinutes } from "./routing";
import { calculateCandidateScore, getPickupBufferMinutes } from "./scoring";
import type {
  AssignmentCandidate,
  AssignmentConfig,
  AssignmentDriver,
  AssignmentExplanationCode,
  AssignmentResult,
  AssignmentTransfer,
  AssignmentVehicle,
  PlannedTransfer,
  RejectedCandidate,
  RoutingProvider
} from "./types";

const finishedTransferStatuses = new Set([
  "completed",
  "cancelled",
  "rejected",
  "no_show"
]);

function addMinutes(date: Date, minutes: number): Date {
  return new Date(date.getTime() + minutes * 60 * 1000);
}

function minutesBetween(later: Date, earlier: Date): number {
  return (later.getTime() - earlier.getTime()) / 60000;
}

function isImmediateTransfer(
  transfer: AssignmentTransfer,
  now: Date,
  config: AssignmentConfig
): boolean {
  return (
    minutesBetween(transfer.requestedPickupAt, now) <=
    config.pickupBufferMinutes
  );
}

function isDriverInShift(driver: AssignmentDriver, at: Date): boolean {
  const started =
    Boolean(driver.shiftStartedAt) &&
    (driver.shiftStartedAt?.getTime() ?? Number.POSITIVE_INFINITY) <=
      at.getTime();
  const notEnded =
    !driver.shiftEndsAt || driver.shiftEndsAt.getTime() >= at.getTime();

  return started && notEnded && driver.status !== "off_shift";
}

function isDriverOperational(driver: AssignmentDriver): boolean {
  return !["off_shift", "break", "incident", "offline"].includes(driver.status);
}

function getLocationAgeMinutes(driver: AssignmentDriver, now: Date): number {
  if (!driver.lastLocation || !driver.lastLocationUpdatedAt) {
    return Number.POSITIVE_INFINITY;
  }

  return Math.max(0, minutesBetween(now, driver.lastLocationUpdatedAt));
}

function getLocationPenalty(
  ageMinutes: number,
  config: AssignmentConfig
): number {
  if (ageMinutes <= 2) {
    return 0;
  }

  if (ageMinutes <= config.locationWarningMinutes) {
    return config.locationWarningPenalty;
  }

  return config.locationStalePenaltyMinutes;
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

function getDriverSchedule(
  driver: AssignmentDriver,
  transfer: AssignmentTransfer,
  plannedTransfers: PlannedTransfer[]
): {
  next: PlannedTransfer | null;
  previous: PlannedTransfer | null;
} {
  const relevant = plannedTransfers
    .filter(
      (planned) =>
        planned.assignedDriverId === driver.id &&
        !finishedTransferStatuses.has(planned.status)
    )
    .sort(
      (left, right) =>
        left.requestedPickupAt.getTime() - right.requestedPickupAt.getTime()
    );
  const previous =
    relevant
      .filter(
        (planned) =>
          planned.requestedPickupAt.getTime() <=
          transfer.requestedPickupAt.getTime()
      )
      .at(-1) ?? null;
  const next =
    relevant.find(
      (planned) =>
        planned.requestedPickupAt.getTime() >
        transfer.requestedPickupAt.getTime()
    ) ?? null;

  return { next, previous };
}

function reject(
  rejected: RejectedCandidate[],
  driver: AssignmentDriver,
  reason: RejectedCandidate["reason"]
) {
  rejected.push({ driverId: driver.id, reason });
}

function getLocationExplanation(ageMinutes: number): AssignmentExplanationCode {
  if (ageMinutes <= 2) {
    return "location_recent";
  }

  return ageMinutes <= 5 ? "location_warning" : "location_stale_accepted";
}

export async function selectBestAssignment({
  config = defaultAssignmentConfig,
  drivers,
  now = new Date(),
  plannedTransfers = [],
  routingProvider,
  transfer,
  vehicles
}: {
  config?: AssignmentConfig;
  drivers: AssignmentDriver[];
  now?: Date;
  plannedTransfers?: PlannedTransfer[];
  routingProvider?: RoutingProvider;
  transfer: AssignmentTransfer;
  vehicles: AssignmentVehicle[];
}): Promise<AssignmentResult> {
  const provider = routingProvider ?? createHaversineRoutingProvider(config);
  const rejected: RejectedCandidate[] = [];
  const candidates: AssignmentCandidate[] = [];
  const immediate = isImmediateTransfer(transfer, now, config);
  const pickupBufferMinutes = getPickupBufferMinutes(transfer, config);
  const latestSafePickupArrival = addMinutes(
    transfer.requestedPickupAt,
    -pickupBufferMinutes
  );
  const serviceRoute = await provider.estimateTravelTime(
    transfer.origin,
    transfer.destination,
    { departureAt: transfer.requestedPickupAt }
  );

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

    if (!driver.lastLocation || !driver.lastLocationUpdatedAt) {
      reject(rejected, driver, "driver_location_missing");
      continue;
    }

    const locationAgeMinutes = getLocationAgeMinutes(driver, now);

    if (locationAgeMinutes > config.locationFreshnessMinutes) {
      reject(rejected, driver, "driver_location_stale");
      continue;
    }

    const { next, previous } = getDriverSchedule(
      driver,
      transfer,
      plannedTransfers
    );
    const previousIsActive = Boolean(
      previous && previous.estimatedArrivalAt.getTime() > now.getTime()
    );

    if (
      ["en_route_to_pickup", "waiting", "transporting"].includes(
        driver.status
      ) &&
      !previousIsActive
    ) {
      reject(rejected, driver, "schedule_conflict");
      continue;
    }
    const availableAt = previousIsActive
      ? addMinutes(
          previous?.estimatedArrivalAt ?? now,
          config.postDropoffBufferMinutes
        )
      : now;
    const startingPoint = previousIsActive
      ? (previous?.destination ?? driver.lastLocation)
      : driver.lastLocation;
    const routeToPickup = await provider.estimateTravelTime(
      startingPoint,
      transfer.origin,
      { departureAt: availableAt }
    );
    const emptyTravelMinutes = travelMinutes(routeToPickup);
    const arrivalAtPickup = addMinutes(availableAt, emptyTravelMinutes);
    const waitingMinutes = Math.max(
      0,
      Math.ceil(minutesBetween(transfer.requestedPickupAt, arrivalAtPickup))
    );
    const marginBeforePickupMinutes = immediate
      ? config.immediatePickupWindowMinutes - emptyTravelMinutes
      : minutesBetween(latestSafePickupArrival, arrivalAtPickup);

    if (
      (immediate && emptyTravelMinutes > config.immediatePickupWindowMinutes) ||
      (!immediate && marginBeforePickupMinutes < 0)
    ) {
      reject(rejected, driver, "arrival_too_late");
      continue;
    }

    const serviceStartsAt = new Date(
      Math.max(transfer.requestedPickupAt.getTime(), arrivalAtPickup.getTime())
    );
    const estimatedDropoffAt = addMinutes(
      serviceStartsAt,
      travelMinutes(serviceRoute)
    );

    if (
      driver.shiftEndsAt &&
      driver.shiftEndsAt.getTime() < estimatedDropoffAt.getTime()
    ) {
      reject(rejected, driver, "driver_off_shift");
      continue;
    }
    let routeToNext = null;
    let marginBeforeNextMinutes: number | null = null;

    if (next) {
      const readyForNextAt = addMinutes(
        estimatedDropoffAt,
        config.postDropoffBufferMinutes
      );
      routeToNext = await provider.estimateTravelTime(
        transfer.destination,
        next.origin,
        { departureAt: readyForNextAt }
      );
      const arrivalAtNextPickup = addMinutes(
        readyForNextAt,
        travelMinutes(routeToNext)
      );
      const nextSafeArrival = addMinutes(
        next.requestedPickupAt,
        -getPickupBufferMinutes(next, config)
      );
      marginBeforeNextMinutes = minutesBetween(
        nextSafeArrival,
        arrivalAtNextPickup
      );

      if (marginBeforeNextMinutes < 0) {
        reject(rejected, driver, "schedule_conflict");
        continue;
      }
    }

    const locationPenalty = getLocationPenalty(locationAgeMinutes, config);
    const score = calculateCandidateScore({
      config,
      driver,
      emptyTravelMinutes,
      hasActiveTransfer: previousIsActive,
      hasFutureTransfer: Boolean(next),
      isFlightRelated: Boolean(transfer.isFlightRelated),
      locationPenalty,
      marginBeforeNextMinutes,
      marginBeforePickupMinutes,
      plannedTransfers,
      waitingMinutes
    });
    const explanation: AssignmentExplanationCode[] = [
      "closest_viable_driver",
      "capacity_confirmed",
      "schedule_margin_confirmed",
      getLocationExplanation(locationAgeMinutes)
    ];

    if (previousIsActive) {
      explanation.push("current_transfer_considered");
    }
    if (next) {
      explanation.push("future_transfer_considered");
    }
    if (transfer.isFlightRelated) {
      explanation.push("airport_buffer_applied");
    }

    candidates.push({
      arrivalAtPickup,
      cost: score.total,
      driver,
      emptyTravelMinutes,
      estimatedDropoffAt,
      explanation,
      isChained: previousIsActive,
      locationAgeMinutes,
      marginBeforeNextMinutes,
      marginBeforePickupMinutes,
      nextTransfer: next,
      previousTransfer: previousIsActive ? previous : null,
      routeToNext,
      routeToPickup,
      score,
      serviceRoute,
      vehicle,
      waitingMinutes
    });
  }

  candidates.sort(
    (left, right) =>
      left.score.total - right.score.total ||
      left.emptyTravelMinutes - right.emptyTravelMinutes ||
      left.driver.id.localeCompare(right.driver.id)
  );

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
        ? (rejected[0]?.reason ?? "no_compatible_candidate")
        : "no_drivers_available",
    rejected,
    status: "needs_attention"
  };
}
