import type {
  DriverStatus,
  FitsStandardVehicle,
  TransferPriority,
  TransferStatus,
  VehicleStatus
} from "@/types/domain";

export type GeoPoint = {
  latitude: number;
  longitude: number;
};

export type AssignmentLocation = GeoPoint & {
  id: string;
  name: string;
};

export type AssignmentVehicle = {
  capacity: number;
  category?: string | null;
  id: string;
  status: VehicleStatus;
};

export type AssignmentDriver = {
  activeIncidentId: string | null;
  assignedVehicleId: string | null;
  id: string;
  lastLocation: GeoPoint | null;
  lastLocationUpdatedAt: Date | null;
  shiftEndsAt: Date | null;
  shiftStartedAt: Date | null;
  status: DriverStatus;
};

export type AssignmentTransfer = {
  destination: AssignmentLocation;
  fitsStandardVehicle?: FitsStandardVehicle;
  id: string;
  isFlightRelated?: boolean;
  luggageCount?: number;
  origin: AssignmentLocation;
  passengerCount: number;
  priority: TransferPriority;
  requiresCapacityReview?: boolean;
  requestedPickupAt: Date;
};

export type PlannedTransfer = {
  assignedDriverId: string;
  destination: AssignmentLocation;
  estimatedArrivalAt: Date;
  id: string;
  origin: AssignmentLocation;
  status: TransferStatus;
};

export type AssignmentConfig = {
  averageKph: number;
  confirmationTimeoutSeconds: number;
  immediatePickupWindowMinutes: number;
  locationFreshnessMinutes: number;
  maxWaitMinutes: number;
  normalSafetyMarginMinutes: number;
  vipSafetyMarginMinutes: number;
};

export type RejectionReason =
  | "driver_off_shift"
  | "driver_unavailable"
  | "driver_without_vehicle"
  | "vehicle_not_found"
  | "vehicle_unavailable"
  | "vehicle_capacity"
  | "capacity_review_required"
  | "driver_incident"
  | "driver_location_stale"
  | "driver_location_missing"
  | "schedule_conflict"
  | "arrival_too_late";

export type AssignmentCandidate = {
  arrivalAtPickup: Date;
  cost: number;
  driver: AssignmentDriver;
  emptyTravelMinutes: number;
  isChained: boolean;
  previousTransfer: PlannedTransfer | null;
  vehicle: AssignmentVehicle;
  waitingMinutes: number;
};

export type RejectedCandidate = {
  driverId: string;
  reason: RejectionReason;
};

export type AssignmentResult =
  | {
      bestCandidate: AssignmentCandidate;
      candidates: AssignmentCandidate[];
      rejected: RejectedCandidate[];
      status: "assigned";
    }
  | {
      alternatives: AssignmentCandidate[];
      candidates: AssignmentCandidate[];
      failureReason: string;
      rejected: RejectedCandidate[];
      status: "needs_attention";
    };
