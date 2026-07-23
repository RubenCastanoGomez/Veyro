import Constants from "expo-constants";

type MobilePublicConfig = {
  apiBaseUrl: string;
  appEnvironment: string;
  supabasePublishableKey: string;
  supabaseUrl: string;
};

const extra = Constants.expoConfig?.extra;

export const publicConfig: MobilePublicConfig = {
  apiBaseUrl: typeof extra?.apiBaseUrl === "string" ? extra.apiBaseUrl : "",
  appEnvironment:
    typeof extra?.appEnvironment === "string"
      ? extra.appEnvironment
      : "development",
  supabasePublishableKey:
    typeof extra?.supabasePublishableKey === "string"
      ? extra.supabasePublishableKey
      : "",
  supabaseUrl: typeof extra?.supabaseUrl === "string" ? extra.supabaseUrl : ""
};

export const hasRequiredServiceConfiguration = Boolean(
  publicConfig.apiBaseUrl &&
  publicConfig.supabasePublishableKey &&
  publicConfig.supabaseUrl
);
