import type {
  ActiveEventSummary,
  AppRole,
  DriverOperationalActivity,
  DriverStatus,
  TransferStatus
} from "@veyro/domain";

export type IsoDateTime = string;

export type MobileCoordinateDto = {
  latitude: number;
  longitude: number;
};

export type MobileRequestContext = {
  eventId: string;
  role: AppRole;
};

export type MobileSessionProfileDto = {
  fullName: string | null;
  id: string;
  phone: string | null;
};

export type MobileSessionContextResponse = {
  activeEvent: ActiveEventSummary | null;
  availableEvents: ActiveEventSummary[];
  profile: MobileSessionProfileDto;
};

export type RegisterDeviceRequest = {
  appVersion: string;
  installationId: string;
  locale: "en" | "es";
  platform: "android" | "ios";
  pushToken: string;
};

export type RegisterDeviceResponse = {
  installationId: string;
  registeredAt: IsoDateTime;
};

export type DriverLocationUpdateRequest = MobileCoordinateDto & {
  accuracyMeters?: number | null;
  headingDegrees?: number | null;
  installationId: string;
  recordedAt: IsoDateTime;
  sequence: number;
  source: "background" | "foreground";
  speedMetersPerSecond?: number | null;
};

export type DriverLocationUpdateResponse = {
  accepted: boolean;
  driverId: string;
  eventId: string;
  recordedAt: IsoDateTime;
  sequence: number;
};

export type DriverAllowedTransferAction =
  | "confirm"
  | "start_route_to_pickup"
  | "mark_arrived"
  | "passenger_on_board"
  | "complete";

export type DriverTransferLocationDto = MobileCoordinateDto & {
  address: string;
  id: string;
  instructions: string | null;
  name: string;
};

export type DriverVehicleDto = {
  category: string;
  id: string;
  make: string;
  model: string;
  plate: string;
};

export type DriverTransferDto = {
  airline: string | null;
  allowedActions: DriverAllowedTransferAction[];
  assignedVehicle: DriverVehicleDto | null;
  destination: DriverTransferLocationDto;
  estimatedArrivalAt: IsoDateTime | null;
  estimatedPickupAt: IsoDateTime | null;
  flightNumber: string | null;
  flightOrigin: string | null;
  flightScheduledArrival: IsoDateTime | null;
  flightTerminal: string | null;
  id: string;
  isFlightRelated: boolean;
  luggageCount: number;
  notes: string | null;
  origin: DriverTransferLocationDto;
  passengerCount: number;
  passengerReference: string;
  requestedPickupAt: IsoDateTime;
  status: TransferStatus;
};

export type DriverIncidentDto = {
  createdAt: IsoDateTime;
  description: string;
  id: string;
  status: "open" | "under_review" | "resolved" | "dismissed";
  transferId: string | null;
  type: string;
};

export type DriverShiftDto = {
  durationSeconds: number;
  id: string;
  startedAt: IsoDateTime;
  status: "active";
};

export type DriverHomeResponse = {
  activity: DriverOperationalActivity;
  activeIncident: DriverIncidentDto | null;
  connectivity: "online";
  currentTransfer: DriverTransferDto | null;
  driverId: string;
  driverStatus: DriverStatus;
  lastLocationAt: IsoDateTime | null;
  nextTransfer: DriverTransferDto | null;
  shift: DriverShiftDto | null;
  vehicle: DriverVehicleDto | null;
};

export type DriverTransferPageResponse = {
  items: DriverTransferDto[];
  nextCursor: string | null;
};

export type DriverIncidentCreateRequest = {
  clientMutationId: string;
  description: string;
  transferId?: string | null;
  type:
    | "delay"
    | "vehicle_issue"
    | "route_issue"
    | "passenger_issue"
    | "medical"
    | "other";
};

export type DriverIncidentCreateResponse = {
  incident: DriverIncidentDto;
};

export type TransferStatusUpdateRequest = {
  expectedStatus: TransferStatus;
  nextStatus: TransferStatus;
  occurredAt: IsoDateTime;
};

export type TransferStatusUpdateResponse = {
  status: TransferStatus;
  transferId: string;
  updatedAt: IsoDateTime;
};

export type MobileDriverSummaryDto = {
  id: string;
  lastLocationAt: IsoDateTime | null;
  status: DriverStatus;
};

export type AuthorizedRouteRequest = {
  destination: MobileCoordinateDto;
  departureAt?: IsoDateTime;
  origin: MobileCoordinateDto;
  transferId?: string;
};

export type AuthorizedRouteResponse = {
  distanceMeters: number;
  durationSeconds: number;
  estimatedArrivalAt: IsoDateTime;
  geometry: MobileCoordinateDto[];
  provider: string;
  trafficDelaySeconds?: number;
};

export type ClientTransferPublicState =
  | "driver_not_assigned"
  | "driver_on_the_way"
  | "driver_ready"
  | "in_progress"
  | "completed"
  | "cancelled"
  | "rejected"
  | "needs_attention";

export type ClientTransferLocationDto = MobileCoordinateDto & {
  address: string;
  id: string;
  name: string;
};

export type ClientAssignedDriverDto = {
  name: string;
};

export type ClientAssignedVehicleDto = {
  make: string;
  model: string;
  plate: string;
};

export type TransferTimelineEntryDto = {
  at: IsoDateTime;
  type: string;
};

export type ClientTransferDto = {
  airline: string | null;
  assignedDriver: ClientAssignedDriverDto | null;
  assignedVehicle: ClientAssignedVehicleDto | null;
  canCancel: boolean;
  canEditNotes: boolean;
  destination: ClientTransferLocationDto;
  driverArrivedAt: IsoDateTime | null;
  estimatedDriverArrivalAt: IsoDateTime | null;
  estimatedPickupAt: IsoDateTime | null;
  flightNumber: string | null;
  flightOrigin: string | null;
  flightScheduledArrival: IsoDateTime | null;
  flightTerminal: string | null;
  id: string;
  isFlightRelated: boolean;
  luggageCount: number;
  nearbyAvailableDriversCount: number | null;
  notes: string | null;
  origin: ClientTransferLocationDto;
  passengerCount: number;
  passengerReference: string;
  publicState: ClientTransferPublicState;
  rejectionReason: string | null;
  requestedPickupAt: IsoDateTime;
  status: TransferStatus;
  timeline: TransferTimelineEntryDto[];
  updatedAt: IsoDateTime;
};

export type ClientTransferPageResponse = {
  items: ClientTransferDto[];
  nextCursor: string | null;
};

export type ClientHomeResponse = {
  currentTransfer: ClientTransferDto | null;
  nextTransfer: ClientTransferDto | null;
  summary: {
    active: number;
    upcoming: number;
  };
};

export type ClientEventLocationDto = ClientTransferLocationDto & {
  instructions: string | null;
  type: string;
};

export type ClientCreateTransferRequest = {
  airline?: string | null;
  destinationLocationId: string;
  eventId: string;
  fitsStandardVehicle: "no" | "unsure" | "yes";
  flightNumber?: string | null;
  flightOrigin?: string | null;
  flightScheduledArrival?: IsoDateTime | null;
  flightTerminal?: string | null;
  isFlightRelated: boolean;
  luggageCount: number;
  notes?: string | null;
  originLocationId: string;
  passengerCount: number;
  passengerReference: string;
  pickupMode: "now" | "scheduled";
  priority: "high" | "normal" | "urgent" | "vip";
  requestedPickupAt?: IsoDateTime | null;
};

export type ClientCreateTransferResponse = {
  created: boolean;
  transferId: string;
};

export type ClientUpdateTransferNotesRequest = {
  expectedUpdatedAt: IsoDateTime;
  notes: string | null;
};

export type ClientCancelTransferRequest = {
  expectedUpdatedAt: IsoDateTime;
};

export type MobileMutationResponse = {
  updatedAt: IsoDateTime;
};

export type CoordinatorOverviewResponse = {
  activeDrivers: number;
  activeTransfers: number;
  needsAttention: number;
  openIncidents: number;
  pendingTransfers: number;
};

export type CoordinatorTransferDto = {
  assignedDriverName: string | null;
  assignedVehicleLabel: string | null;
  clientName: string;
  clientPhone: string | null;
  destinationName: string;
  driverPhone: string | null;
  flightNumber: string | null;
  id: string;
  luggageCount: number;
  notes: string | null;
  originName: string;
  passengerCount: number;
  passengerReference: string;
  requestedPickupAt: IsoDateTime;
  status: TransferStatus;
  timeline: TransferTimelineEntryDto[];
  updatedAt: IsoDateTime;
};

export type CoordinatorTransferPageResponse = {
  items: CoordinatorTransferDto[];
  nextCursor: string | null;
};

export type CoordinatorDriverMapDto = MobileCoordinateDto & {
  activity: DriverOperationalActivity;
  activeTransferId: string | null;
  destinationName: string | null;
  driverId: string;
  freshness: "fresh" | "offline" | "stale";
  lastLocationAt: IsoDateTime;
  name: string;
  originName: string | null;
  phone: string | null;
  status: DriverStatus;
  vehicleLabel: string | null;
};

export type CoordinatorEventLocationDto = ClientEventLocationDto;

export type CoordinatorLiveMapResponse = {
  drivers: CoordinatorDriverMapDto[];
  locations: CoordinatorEventLocationDto[];
  observedAt: IsoDateTime;
};

export type CoordinatorIncidentDto = {
  createdAt: IsoDateTime;
  description: string;
  driverName: string | null;
  id: string;
  status: "dismissed" | "open" | "resolved" | "under_review";
  transferId: string | null;
  type: string;
};

export type CoordinatorIncidentPageResponse = {
  items: CoordinatorIncidentDto[];
  nextCursor: string | null;
};

export type CoordinatorDriverDto = {
  activity: DriverOperationalActivity;
  currentTransferId: string | null;
  freshness: "fresh" | "offline" | "stale";
  id: string;
  lastLocationAt: IsoDateTime | null;
  name: string;
  phone: string | null;
  shiftStartedAt: IsoDateTime | null;
  status: DriverStatus;
  vehicleLabel: string | null;
};

export type CoordinatorRejectTransferRequest = {
  expectedUpdatedAt: IsoDateTime;
  note: string;
  reason:
    | "cannot_reach_pickup_in_time"
    | "invalid_route_details"
    | "no_available_driver"
    | "no_vehicle_capacity"
    | "operational_conflict"
    | "other";
};

export type CoordinatorUpdateIncidentRequest = {
  status: "dismissed" | "resolved" | "under_review";
};

export type MobileVersionPolicyResponse = {
  android: { latest: string | null; minimum: string | null };
  ios: { latest: string | null; minimum: string | null };
};
