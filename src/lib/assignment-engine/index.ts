export { defaultAssignmentConfig } from "./config";
export { estimateTravelMinutes, haversineDistanceKm } from "./distance";
export { getRequiredVehicleCapacity, selectBestAssignment } from "./engine";
export {
  getCoordinateFailureReason,
  hasValidCoordinates,
  isAutomaticTransferEligible
} from "./guards";
export {
  createHaversineRoutingProvider,
  createFallbackRoutingProvider,
  createTomTomRoutingProvider,
  RoutingProviderError,
  travelMinutes
} from "./routing";
export type {
  AssignmentCandidate,
  AssignmentConfig,
  AssignmentDriver,
  AssignmentLocation,
  AssignmentResult,
  AssignmentScore,
  AssignmentTransfer,
  AssignmentVehicle,
  GeoPoint,
  PlannedTransfer,
  RejectedCandidate,
  RejectionReason,
  RouteGeometry,
  RouteGeometryProvider,
  RoutingOptions,
  RoutingProvider,
  TravelEstimate
} from "./types";
