import Constants from "expo-constants";

type MobilePublicConfig = {
  apiBaseUrl: string;
  appEnvironment: string;
  appScheme: string;
  supabasePublishableKey: string;
  supabaseUrl: string;
};

type MobilePublicEnvironment = {
  EXPO_PUBLIC_API_BASE_URL?: string;
  EXPO_PUBLIC_SUPABASE_ANON_KEY?: string;
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY?: string;
  EXPO_PUBLIC_SUPABASE_URL?: string;
};

const extra = Constants.expoConfig?.extra;

const publicEnvironment: MobilePublicEnvironment = {
  EXPO_PUBLIC_API_BASE_URL: process.env.EXPO_PUBLIC_API_BASE_URL,
  EXPO_PUBLIC_SUPABASE_ANON_KEY: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
    process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  EXPO_PUBLIC_SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL
};

export function resolvePublicConfig(
  value: Record<string, unknown> | null | undefined,
  environment: MobilePublicEnvironment = publicEnvironment
): MobilePublicConfig {
  return {
    apiBaseUrl: environment.EXPO_PUBLIC_API_BASE_URL ?? "",
    appEnvironment:
      typeof value?.appEnvironment === "string"
        ? value.appEnvironment
        : "development",
    appScheme:
      typeof value?.appScheme === "string" ? value.appScheme : "veyro-dev",
    supabasePublishableKey:
      environment.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
      environment.EXPO_PUBLIC_SUPABASE_ANON_KEY ??
      "",
    supabaseUrl: environment.EXPO_PUBLIC_SUPABASE_URL ?? ""
  };
}

export const publicConfig = resolvePublicConfig(extra);

export function isAllowedPublicSupabaseUrl(
  value: string,
  environment = publicConfig.appEnvironment
) {
  try {
    const url = new URL(value);
    const isLocalDevelopment =
      environment === "development" &&
      url.protocol === "http:" &&
      (url.hostname === "localhost" || url.hostname === "127.0.0.1");

    return url.protocol === "https:" || isLocalDevelopment;
  } catch {
    return false;
  }
}

export const hasRequiredSupabaseConfiguration = Boolean(
  publicConfig.supabasePublishableKey &&
  isAllowedPublicSupabaseUrl(publicConfig.supabaseUrl)
);

export const hasRequiredServiceConfiguration = Boolean(
  publicConfig.apiBaseUrl && hasRequiredSupabaseConfiguration
);
