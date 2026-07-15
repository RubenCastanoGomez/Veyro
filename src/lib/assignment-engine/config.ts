import type { AssignmentConfig } from "./types";

export const defaultAssignmentConfig: AssignmentConfig = {
  activeTransferPenalty: 5,
  airportPickupBufferMinutes: 10,
  airportRiskPenalty: 3,
  averageKph: 35,
  confirmationTimeoutSeconds: 60,
  immediatePickupWindowMinutes: 45,
  locationFreshnessMinutes: 10,
  locationStalePenaltyMinutes: 10,
  locationWarningMinutes: 5,
  locationWarningPenalty: 3,
  maxWaitMinutes: 45,
  minimumTravelMinutes: 3,
  pickupBufferMinutes: 5,
  postDropoffBufferMinutes: 10,
  tightFuturePenalty: 15,
  tightPickupPenalty: 20,
  tightScheduleThresholdMinutes: 5,
  urbanFactor: 1.25
};
