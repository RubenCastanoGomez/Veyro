import type {
  DriverStatus,
  IncidentStatus,
  TransferPriority,
  TransferStatus,
  VehicleStatus
} from "@/types/domain";

export type AlertSeverity = "critical" | "warning" | "info";
export type AlertCategory =
  "driver" | "incident" | "resource" | "transfer" | "vehicle";

export type OperationalAlert = {
  category: AlertCategory;
  description: string;
  descriptionKey?: string;
  descriptionValues?: Record<string, number | string>;
  href?: string;
  id: string;
  severity: AlertSeverity;
  title: string;
  titleKey?: string;
  titleValues?: Record<string, number | string>;
};

export type AlertTransfer = {
  assignedDriverId: string | null;
  estimatedPickupAt: string | null;
  id: string;
  passengerReference: string;
  priority: TransferPriority;
  reassignmentReason: string | null;
  requestedPickupAt: string;
  status: TransferStatus;
};

export type AlertDriver = {
  activeIncidentId: string | null;
  assignedVehicleId: string | null;
  id: string;
  lastLocationUpdatedAt: string | null;
  status: DriverStatus;
};

export type AlertVehicle = {
  id: string;
  plate: string;
  status: VehicleStatus;
};

export type AlertIncident = {
  description: string;
  driverId: string | null;
  id: string;
  status: IncidentStatus;
  transferId: string | null;
  type: string;
};

export type BuildOperationalAlertsInput = {
  drivers: AlertDriver[];
  incidents: AlertIncident[];
  now?: Date;
  staleLocationMinutes?: number;
  transfers: AlertTransfer[];
  vehicles: AlertVehicle[];
};

const activeTransferStatuses: TransferStatus[] = [
  "requested",
  "assigning",
  "assigned",
  "confirmed",
  "driver_en_route",
  "driver_arrived",
  "passenger_on_board",
  "in_progress",
  "needs_attention"
];

const activeDriverStatuses: DriverStatus[] = [
  "available",
  "standby",
  "reserved",
  "en_route_to_pickup",
  "waiting",
  "transporting",
  "break",
  "incident"
];

const severityRank: Record<AlertSeverity, number> = {
  critical: 0,
  warning: 1,
  info: 2
};

function minutesUntil(value: string, now: Date) {
  return (new Date(value).getTime() - now.getTime()) / 60000;
}

function isLocationFresh(
  lastLocationUpdatedAt: string | null,
  now: Date,
  staleLocationMinutes: number
) {
  if (!lastLocationUpdatedAt) {
    return false;
  }

  const ageMinutes =
    (now.getTime() - new Date(lastLocationUpdatedAt).getTime()) / 60000;

  return ageMinutes <= staleLocationMinutes;
}

function isDriverEligibleForAutoAssignment(
  driver: AlertDriver,
  now: Date,
  staleLocationMinutes: number
) {
  return (
    ["available", "standby"].includes(driver.status) &&
    Boolean(driver.assignedVehicleId) &&
    !driver.activeIncidentId &&
    isLocationFresh(driver.lastLocationUpdatedAt, now, staleLocationMinutes)
  );
}

export function buildOperationalAlerts({
  drivers,
  incidents,
  now = new Date(),
  staleLocationMinutes = 20,
  transfers,
  vehicles
}: BuildOperationalAlertsInput): OperationalAlert[] {
  const alerts: OperationalAlert[] = [];
  const openIncidents = incidents.filter((incident) =>
    ["open", "under_review"].includes(incident.status)
  );
  const pendingDemand = transfers.filter((transfer) =>
    ["requested", "assigning", "needs_attention"].includes(transfer.status)
  );
  const eligibleDrivers = drivers.filter((driver) =>
    isDriverEligibleForAutoAssignment(driver, now, staleLocationMinutes)
  );

  for (const transfer of transfers) {
    const minutesToPickup = minutesUntil(transfer.requestedPickupAt, now);

    if (transfer.status === "needs_attention") {
      alerts.push({
        category: "transfer",
        description:
          transfer.reassignmentReason ??
          "No se ha encontrado una asignación automática viable.",
        descriptionKey: transfer.reassignmentReason
          ? undefined
          : "alertRules.transferNeedsAttentionDescription",
        href: `/coordinator/transfers/${transfer.id}`,
        id: `transfer-needs-attention-${transfer.id}`,
        severity: "critical",
        title: `${transfer.passengerReference} necesita intervención`,
        titleKey: "alertRules.transferNeedsAttentionTitle",
        titleValues: {
          passenger: transfer.passengerReference
        }
      });
    }

    if (
      ["requested", "assigning"].includes(transfer.status) &&
      minutesToPickup <= 30
    ) {
      alerts.push({
        category: "transfer",
        description: `Recogida prevista en ${Math.max(0, Math.round(minutesToPickup))} min y todavía sin confirmar.`,
        descriptionKey: "alertRules.transferStartingSoonDescription",
        descriptionValues: {
          minutes: Math.max(0, Math.round(minutesToPickup))
        },
        href: `/coordinator/transfers/${transfer.id}`,
        id: `transfer-starting-soon-${transfer.id}`,
        severity: minutesToPickup <= 10 ? "critical" : "warning",
        title: `${transfer.passengerReference} pendiente de asignación`,
        titleKey: "alertRules.transferStartingSoonTitle",
        titleValues: {
          passenger: transfer.passengerReference
        }
      });
    }

    if (
      ["vip", "urgent"].includes(transfer.priority) &&
      ["requested", "assigning", "needs_attention"].includes(transfer.status)
    ) {
      alerts.push({
        category: "transfer",
        description: `Prioridad ${transfer.priority}; conviene resolver la asignación antes de que afecte a la operación.`,
        descriptionKey: "alertRules.priorityRiskDescription",
        href: `/coordinator/transfers/${transfer.id}`,
        id: `priority-risk-${transfer.id}`,
        severity: transfer.priority === "urgent" ? "critical" : "warning",
        title: `${transfer.passengerReference} es ${transfer.priority}`,
        titleKey: "alertRules.priorityRiskTitle",
        titleValues: {
          passenger: transfer.passengerReference
        }
      });
    }

    if (
      transfer.estimatedPickupAt &&
      activeTransferStatuses.includes(transfer.status)
    ) {
      const pickupDelayMinutes =
        (new Date(transfer.estimatedPickupAt).getTime() -
          new Date(transfer.requestedPickupAt).getTime()) /
        60000;
      const toleratedDelay = transfer.priority === "vip" ? 10 : 15;

      if (pickupDelayMinutes > toleratedDelay) {
        alerts.push({
          category: "transfer",
          description: `ETA de recogida ${Math.round(pickupDelayMinutes)} min por encima de la hora solicitada.`,
          descriptionKey: "alertRules.delayRiskDescription",
          descriptionValues: {
            minutes: Math.round(pickupDelayMinutes)
          },
          href: `/coordinator/transfers/${transfer.id}`,
          id: `delay-risk-${transfer.id}`,
          severity: transfer.priority === "vip" ? "critical" : "warning",
          title: `${transfer.passengerReference} tiene riesgo de retraso`,
          titleKey: "alertRules.delayRiskTitle",
          titleValues: {
            passenger: transfer.passengerReference
          }
        });
      }
    }
  }

  for (const driver of drivers) {
    if (
      activeDriverStatuses.includes(driver.status) &&
      !isLocationFresh(driver.lastLocationUpdatedAt, now, staleLocationMinutes)
    ) {
      alerts.push({
        category: "driver",
        description: driver.lastLocationUpdatedAt
          ? "La última ubicación del driver está desactualizada."
          : "El driver todavía no ha compartido ubicación.",
        descriptionKey: driver.lastLocationUpdatedAt
          ? "alertRules.driverStaleLocationDescription"
          : "alertRules.driverMissingLocationDescription",
        href: "/coordinator/drivers",
        id: `driver-location-${driver.id}`,
        severity: driver.status === "reserved" ? "critical" : "warning",
        title: "Driver sin ubicación reciente",
        titleKey: "alertRules.driverLocationTitle"
      });
    }

    if (
      ["available", "standby", "reserved"].includes(driver.status) &&
      !driver.assignedVehicleId
    ) {
      alerts.push({
        category: "driver",
        description:
          "El driver no puede recibir asignaciones automáticas hasta tener vehículo.",
        descriptionKey: "alertRules.driverNoVehicleDescription",
        href: "/coordinator/drivers",
        id: `driver-no-vehicle-${driver.id}`,
        severity: "warning",
        title: "Driver sin vehículo asignado",
        titleKey: "alertRules.driverNoVehicleTitle"
      });
    }

    if (driver.status === "incident" || driver.activeIncidentId) {
      alerts.push({
        category: "driver",
        description: "Hay una incidencia activa asociada al driver.",
        descriptionKey: "alertRules.driverIncidentDescription",
        href: "/coordinator/incidents",
        id: `driver-incident-${driver.id}`,
        severity: "critical",
        title: "Driver con incidencia activa",
        titleKey: "alertRules.driverIncidentTitle"
      });
    }
  }

  for (const vehicle of vehicles) {
    if (["maintenance", "out_of_service"].includes(vehicle.status)) {
      alerts.push({
        category: "vehicle",
        description: `${vehicle.plate} está marcado como ${vehicle.status}.`,
        descriptionKey: "alertRules.vehicleUnavailableDescription",
        descriptionValues: {
          plate: vehicle.plate
        },
        href: "/coordinator/vehicles",
        id: `vehicle-${vehicle.id}`,
        severity: "warning",
        title: "Vehículo no operativo",
        titleKey: "alertRules.vehicleUnavailableTitle"
      });
    }
  }

  for (const incident of openIncidents) {
    alerts.push({
      category: "incident",
      description: incident.description,
      href: "/coordinator/incidents",
      id: `incident-${incident.id}`,
      severity: incident.status === "open" ? "critical" : "warning",
      title: `Incidencia ${incident.type}`,
      titleKey: "alertRules.incidentTitle"
    });
  }

  if (pendingDemand.length > eligibleDrivers.length) {
    alerts.push({
      category: "resource",
      description: `${pendingDemand.length} transfers pendientes frente a ${eligibleDrivers.length} drivers elegibles para autoasignación.`,
      descriptionKey: "alertRules.resourceDemandDescription",
      descriptionValues: {
        drivers: eligibleDrivers.length,
        transfers: pendingDemand.length
      },
      href: "/coordinator/transfers",
      id: "resource-demand",
      severity: "critical",
      title: "Demanda superior a recursos disponibles",
      titleKey: "alertRules.resourceDemandTitle"
    });
  }

  return alerts.sort(
    (first, second) =>
      severityRank[first.severity] - severityRank[second.severity] ||
      first.title.localeCompare(second.title)
  );
}
