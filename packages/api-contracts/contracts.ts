import type {
  ActiveEventSummary,
  AppRole,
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
  recordedAt: IsoDateTime;
  sequence?: number;
  speedMetersPerSecond?: number | null;
};

export type DriverLocationUpdateResponse = {
  accepted: boolean;
  recordedAt: IsoDateTime;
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
