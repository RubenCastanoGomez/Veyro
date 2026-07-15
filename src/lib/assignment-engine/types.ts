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
  isFlightRelated?: boolean;
  origin: AssignmentLocation;
  requestedPickupAt: Date;
  status: TransferStatus;
};

export type AssignmentConfig = {
  activeTransferPenalty: number;
  airportPickupBufferMinutes: number;
  airportRiskPenalty: number;
  averageKph: number;
  confirmationTimeoutSeconds: number;
  immediatePickupWindowMinutes: number;
  locationFreshnessMinutes: number;
  locationStalePenaltyMinutes: number;
  locationWarningMinutes: number;
  locationWarningPenalty: number;
  maxWaitMinutes: number;
  minimumTravelMinutes: number;
  pickupBufferMinutes: number;
  postDropoffBufferMinutes: number;
  tightFuturePenalty: number;
  tightPickupPenalty: number;
  tightScheduleThresholdMinutes: number;
  urbanFactor: number;
};

export type RoutingConfidence = "low" | "medium" | "high";

export type TravelEstimate = {
  confidence: RoutingConfidence;
  distanceMeters: number;
  durationSeconds: number;
  fallbackReason?: string;
  noTrafficDurationSeconds?: number;
  provider: string;
  trafficDelaySeconds?: number;
};

export type RouteGeometry = TravelEstimate & {
  points: GeoPoint[];
};

export type RoutingOptions = {
  departureAt?: Date;
};

export interface RoutingProvider {
  estimateTravelTime(
    from: GeoPoint,
    to: GeoPoint,
    options?: RoutingOptions
  ): Promise<TravelEstimate>;
  readonly name: string;
}

export interface RouteGeometryProvider extends RoutingProvider {
  getRouteGeometry(
    from: GeoPoint,
    to: GeoPoint,
    options?: RoutingOptions
  ): Promise<RouteGeometry>;
}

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

export type AssignmentScore = {
  risk: number;
  time: number;
  total: number;
  viability: number;
  workload: number;
};

export type AssignmentExplanationCode =
  | "closest_viable_driver"
  | "current_transfer_considered"
  | "future_transfer_considered"
  | "location_recent"
  | "location_warning"
  | "location_stale_accepted"
  | "airport_buffer_applied"
  | "capacity_confirmed"
  | "schedule_margin_confirmed";

export type AssignmentCandidate = {
  arrivalAtPickup: Date;
  cost: number;
  driver: AssignmentDriver;
  emptyTravelMinutes: number;
  estimatedDropoffAt: Date;
  explanation: AssignmentExplanationCode[];
  isChained: boolean;
  locationAgeMinutes: number;
  marginBeforeNextMinutes: number | null;
  marginBeforePickupMinutes: number;
  nextTransfer: PlannedTransfer | null;
  previousTransfer: PlannedTransfer | null;
  routeToNext: TravelEstimate | null;
  routeToPickup: TravelEstimate;
  score: AssignmentScore;
  serviceRoute: TravelEstimate;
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
