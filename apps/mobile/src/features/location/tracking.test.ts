import * as Location from "expo-location";

import { pendingLocationStore, trackingStateStore } from "./tracking-state";
import {
  getDriverTrackingStatus,
  startDriverTracking,
  stopDriverTracking
} from "./tracking";

jest.mock("expo-location", () => ({
  Accuracy: { Balanced: 3, High: 4 },
  ActivityType: { AutomotiveNavigation: 1 },
  PermissionStatus: { GRANTED: "granted" },
  getBackgroundPermissionsAsync: jest.fn(),
  getForegroundPermissionsAsync: jest.fn(),
  hasStartedLocationUpdatesAsync: jest.fn(),
  requestBackgroundPermissionsAsync: jest.fn(),
  requestForegroundPermissionsAsync: jest.fn(),
  startLocationUpdatesAsync: jest.fn(),
  stopLocationUpdatesAsync: jest.fn()
}));

jest.mock("./background-task", () => ({
  DRIVER_LOCATION_TASK: "veyro-driver-current-location"
}));

jest.mock("./installation", () => ({
  getInstallationId: jest.fn(async () => "00000000-0000-4000-8000-000000000001")
}));

jest.mock("./location-client", () => ({
  sendCurrentDriverLocation: jest.fn()
}));

jest.mock("./tracking-state", () => ({
  pendingLocationStore: {
    clear: jest.fn(async () => undefined),
    get: jest.fn(async () => null),
    set: jest.fn(async () => undefined)
  },
  trackingStateStore: {
    clear: jest.fn(async () => undefined),
    get: jest.fn(async () => null),
    set: jest.fn(async () => undefined)
  }
}));

const mockedLocation = jest.mocked(Location);
const mockedPendingStore = jest.mocked(pendingLocationStore);
const mockedTrackingStore = jest.mocked(trackingStateStore);

describe("driver location tracking lifecycle", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockedLocation.getForegroundPermissionsAsync.mockResolvedValue({
      canAskAgain: true,
      expires: "never",
      granted: true,
      status: Location.PermissionStatus.GRANTED
    });
    mockedLocation.getBackgroundPermissionsAsync.mockResolvedValue({
      canAskAgain: true,
      expires: "never",
      granted: true,
      status: Location.PermissionStatus.GRANTED
    });
  });

  it("does not report tracking as running when native updates stopped", async () => {
    mockedLocation.hasStartedLocationUpdatesAsync.mockResolvedValue(false);

    await expect(getDriverTrackingStatus()).resolves.toMatchObject({
      running: false
    });
  });

  it("starts native updates without trying to stop a stale task registration", async () => {
    mockedLocation.hasStartedLocationUpdatesAsync.mockResolvedValue(false);

    await expect(
      startDriverTracking("00000000-0000-4000-8000-000000000002", null, {
        requestPermissions: false
      })
    ).resolves.toMatchObject({ started: true, status: "active" });

    expect(mockedLocation.stopLocationUpdatesAsync).not.toHaveBeenCalled();
    expect(mockedLocation.startLocationUpdatesAsync).toHaveBeenCalledWith(
      "veyro-driver-current-location",
      expect.any(Object)
    );
  });

  it("stops only active native updates and clears tracking state", async () => {
    mockedLocation.hasStartedLocationUpdatesAsync.mockResolvedValue(true);

    await stopDriverTracking();

    expect(mockedLocation.stopLocationUpdatesAsync).toHaveBeenCalledWith(
      "veyro-driver-current-location"
    );
    expect(mockedPendingStore.clear).toHaveBeenCalledTimes(1);
    expect(mockedTrackingStore.clear).toHaveBeenCalledTimes(1);
  });
});
