import type {
  AssignmentType,
  TransferEventType,
  TransferPriority,
  TransferStatus
} from "@/types/domain";

export type MetricsTransfer = {
  assignedDriverId: string | null;
  assignedVehicleId: string | null;
  assignmentType: AssignmentType | null;
  createdAt: string;
  destinationLocationId: string;
  estimatedPickupAt: string | null;
  id: string;
  originLocationId: string;
  priority: TransferPriority;
  requestedPickupAt: string;
  status: TransferStatus;
};

export type MetricsTransferEvent = {
  createdAt: string;
  eventType: TransferEventType;
  transferId: string;
};

export type MetricsLocation = {
  id: string;
  latitude: number;
  longitude: number;
};

export type MetricsDriver = {
  id: string;
  label: string;
};

export type MetricsVehicle = {
  id: string;
  label: string;
};

export type EntityMetric = {
  active: number;
  completed: number;
  id: string;
  label: string;
  total: number;
};

export type VehicleUtilizationMetric = EntityMetric & {
  utilizationRate: number;
};

export type OperationsMetrics = {
  assignedAutomatically: number;
  automationRate: number;
  averageAssignmentMinutes: number | null;
  cancelledTransfers: number;
  chainedTransfers: number;
  completedTransfers: number;
  coordinatorInterventionRate: number;
  delayedTransfers: number;
  emptyMileageReductionKm: number;
  estimatedActualEmptyKm: number;
  estimatedBaselineEmptyKm: number;
  servicesByDriver: EntityMetric[];
  totalTransfers: number;
  transfersRequiringIntervention: number;
  vehicleUtilization: VehicleUtilizationMetric[];
};

const activeStatuses: TransferStatus[] = [
  "assigned",
  "confirmed",
  "driver_en_route",
  "driver_arrived",
  "passenger_on_board",
  "in_progress"
];

function safeRate(numerator: number, denominator: number) {
  return denominator > 0 ? numerator / denominator : 0;
}

function toMinutes(milliseconds: number) {
  return milliseconds / 60000;
}

function toRadians(value: number) {
  return (value * Math.PI) / 180;
}

function distanceKm(from: MetricsLocation, to: MetricsLocation) {
  const earthRadiusKm = 6371;
  const latitudeDelta = toRadians(to.latitude - from.latitude);
  const longitudeDelta = toRadians(to.longitude - from.longitude);
  const fromLatitude = toRadians(from.latitude);
  const toLatitude = toRadians(to.latitude);
  const a =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(fromLatitude) *
      Math.cos(toLatitude) *
      Math.sin(longitudeDelta / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return earthRadiusKm * c;
}

function getAssignmentDurationsMinutes(
  transfers: MetricsTransfer[],
  events: MetricsTransferEvent[]
) {
  const eventsByTransfer = new Map<string, MetricsTransferEvent[]>();

  for (const event of events) {
    const items = eventsByTransfer.get(event.transferId) ?? [];
    items.push(event);
    eventsByTransfer.set(event.transferId, items);
  }

  return transfers.flatMap((transfer) => {
    const transferEvents = eventsByTransfer.get(transfer.id) ?? [];
    const createdEvent = transferEvents
      .filter((event) => event.eventType === "transfer_created")
      .sort((first, second) =>
        first.createdAt.localeCompare(second.createdAt)
      )[0];
    const assignedEvent = transferEvents
      .filter((event) =>
        ["driver_assigned", "vehicle_assigned"].includes(event.eventType)
      )
      .sort((first, second) =>
        first.createdAt.localeCompare(second.createdAt)
      )[0];

    if (!assignedEvent) {
      return [];
    }

    const start = new Date(createdEvent?.createdAt ?? transfer.createdAt);
    const end = new Date(assignedEvent.createdAt);
    const duration = toMinutes(end.getTime() - start.getTime());

    return duration >= 0 ? [duration] : [];
  });
}

function isDelayed(transfer: MetricsTransfer) {
  if (!transfer.estimatedPickupAt) {
    return false;
  }

  const delayMinutes = toMinutes(
    new Date(transfer.estimatedPickupAt).getTime() -
      new Date(transfer.requestedPickupAt).getTime()
  );
  const toleratedDelay = transfer.priority === "vip" ? 10 : 15;

  return delayMinutes > toleratedDelay;
}

function buildEntityMetrics<T extends { id: string; label: string }>(
  entities: T[],
  transfers: MetricsTransfer[],
  getEntityId: (transfer: MetricsTransfer) => string | null
): EntityMetric[] {
  const entityById = new Map(entities.map((entity) => [entity.id, entity]));
  const knownIds = new Set(entities.map((entity) => entity.id));

  for (const transfer of transfers) {
    const entityId = getEntityId(transfer);

    if (entityId) {
      knownIds.add(entityId);
    }
  }

  return Array.from(knownIds)
    .map((id) => {
      const scopedTransfers = transfers.filter(
        (transfer) => getEntityId(transfer) === id
      );
      const entity = entityById.get(id);

      return {
        active: scopedTransfers.filter((transfer) =>
          activeStatuses.includes(transfer.status)
        ).length,
        completed: scopedTransfers.filter(
          (transfer) => transfer.status === "completed"
        ).length,
        id,
        label: entity?.label ?? `${id.slice(0, 8)}...`,
        total: scopedTransfers.length
      };
    })
    .sort(
      (first, second) =>
        second.total - first.total || first.label.localeCompare(second.label)
    );
}

export function buildOperationsMetrics({
  drivers,
  events,
  locations,
  transfers,
  vehicles
}: {
  drivers: MetricsDriver[];
  events: MetricsTransferEvent[];
  locations: MetricsLocation[];
  transfers: MetricsTransfer[];
  vehicles: MetricsVehicle[];
}): OperationsMetrics {
  const totalTransfers = transfers.length;
  const assignedAutomatically = transfers.filter((transfer) =>
    ["automatic", "chained"].includes(transfer.assignmentType ?? "")
  ).length;
  const interventionTransferIds = new Set<string>();

  for (const transfer of transfers) {
    if (
      transfer.status === "needs_attention" ||
      transfer.assignmentType === "manual"
    ) {
      interventionTransferIds.add(transfer.id);
    }
  }

  for (const event of events) {
    if (
      [
        "assignment_failed",
        "coordinator_intervention",
        "transfer_reassigned"
      ].includes(event.eventType)
    ) {
      interventionTransferIds.add(event.transferId);
    }
  }

  const assignmentDurations = getAssignmentDurationsMinutes(transfers, events);
  const locationById = new Map(
    locations.map((location) => [location.id, location])
  );
  const estimatedBaselineEmptyKm = transfers.reduce((total, transfer) => {
    const origin = locationById.get(transfer.originLocationId);
    const destination = locationById.get(transfer.destinationLocationId);

    if (!origin || !destination) {
      return total;
    }

    return total + distanceKm(origin, destination);
  }, 0);
  const estimatedActualEmptyKm = transfers.reduce((total, transfer) => {
    const origin = locationById.get(transfer.originLocationId);
    const destination = locationById.get(transfer.destinationLocationId);

    if (!origin || !destination) {
      return total;
    }

    const baseline = distanceKm(origin, destination);
    const multiplier = transfer.assignmentType === "chained" ? 0.25 : 1;

    return total + baseline * multiplier;
  }, 0);
  const servicesByDriver = buildEntityMetrics(
    drivers,
    transfers,
    (transfer) => transfer.assignedDriverId
  );
  const vehicleEntityMetrics = buildEntityMetrics(
    vehicles,
    transfers,
    (transfer) => transfer.assignedVehicleId
  );

  return {
    assignedAutomatically,
    automationRate: safeRate(assignedAutomatically, totalTransfers),
    averageAssignmentMinutes:
      assignmentDurations.length > 0
        ? assignmentDurations.reduce((total, value) => total + value, 0) /
          assignmentDurations.length
        : null,
    cancelledTransfers: transfers.filter(
      (transfer) => transfer.status === "cancelled"
    ).length,
    chainedTransfers: transfers.filter(
      (transfer) => transfer.assignmentType === "chained"
    ).length,
    completedTransfers: transfers.filter(
      (transfer) => transfer.status === "completed"
    ).length,
    coordinatorInterventionRate: safeRate(
      interventionTransferIds.size,
      totalTransfers
    ),
    delayedTransfers: transfers.filter(isDelayed).length,
    emptyMileageReductionKm: Math.max(
      0,
      estimatedBaselineEmptyKm - estimatedActualEmptyKm
    ),
    estimatedActualEmptyKm,
    estimatedBaselineEmptyKm,
    servicesByDriver,
    totalTransfers,
    transfersRequiringIntervention: interventionTransferIds.size,
    vehicleUtilization: vehicleEntityMetrics.map((metric) => ({
      ...metric,
      utilizationRate: safeRate(metric.total, totalTransfers)
    }))
  };
}
