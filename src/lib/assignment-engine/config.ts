import type { AssignmentConfig } from "./types";

export const defaultAssignmentConfig: AssignmentConfig = {
  averageKph: 35,
  confirmationTimeoutSeconds: 60,
  immediatePickupWindowMinutes: 45,
  locationFreshnessMinutes: 20,
  maxWaitMinutes: 45,
  normalSafetyMarginMinutes: 15,
  vipSafetyMarginMinutes: 25
};
