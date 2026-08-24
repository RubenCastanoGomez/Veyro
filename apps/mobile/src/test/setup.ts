jest.mock("expo-constants", () => ({
  expoConfig: {
    extra: {
      apiBaseUrl: "",
      appScheme: "veyro-dev",
      appEnvironment: "development",
      supabasePublishableKey: "",
      supabaseUrl: ""
    }
  }
}));

jest.mock("expo-secure-store", () => ({
  deleteItemAsync: jest.fn(),
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn()
}));

jest.mock("@react-native-community/netinfo", () => ({
  __esModule: true,
  default: {
    addEventListener: jest.fn(() => jest.fn()),
    fetch: jest.fn(async () => ({
      isConnected: true,
      isInternetReachable: true
    }))
  }
}));

jest.mock("expo-linking", () => ({
  addEventListener: jest.fn(() => ({ remove: jest.fn() })),
  createURL: jest.fn(
    (path: string, options?: { scheme?: string }) =>
      `${options?.scheme ?? "veyro-dev"}://${path.replace(/^\//, "")}`
  ),
  getInitialURL: jest.fn(async () => null)
}));

jest.mock("expo-notifications", () => ({
  AndroidImportance: { HIGH: 4 },
  addNotificationResponseReceivedListener: jest.fn(() => ({
    remove: jest.fn()
  })),
  clearLastNotificationResponse: jest.fn(),
  getExpoPushTokenAsync: jest.fn(async () => ({ data: "ExpoPushToken[test]" })),
  getLastNotificationResponse: jest.fn(() => null),
  getPermissionsAsync: jest.fn(async () => ({ status: "granted" })),
  requestPermissionsAsync: jest.fn(async () => ({ status: "granted" })),
  setNotificationChannelAsync: jest.fn(async () => null)
}));
