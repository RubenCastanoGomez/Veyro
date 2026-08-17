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
