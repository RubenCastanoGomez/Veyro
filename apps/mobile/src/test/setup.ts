jest.mock("expo-constants", () => ({
  expoConfig: {
    extra: {
      apiBaseUrl: "",
      appEnvironment: "development",
      supabasePublishableKey: "",
      supabaseUrl: ""
    }
  }
}));
