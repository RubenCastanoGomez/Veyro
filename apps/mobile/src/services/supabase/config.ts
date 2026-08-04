import { isAllowedPublicSupabaseUrl, publicConfig } from "@mobile/config";

export type MobileSupabaseConfiguration = {
  publishableKey: string;
  url: string;
};

export type SupabaseConfigurationResult =
  | { configuration: MobileSupabaseConfiguration; ok: true }
  | { code: "missing_configuration"; ok: false };

export function resolveSupabaseConfiguration(
  url = publicConfig.supabaseUrl,
  publishableKey = publicConfig.supabasePublishableKey,
  environment = publicConfig.appEnvironment
): SupabaseConfigurationResult {
  if (
    !publishableKey.trim() ||
    !isAllowedPublicSupabaseUrl(url.trim(), environment)
  ) {
    return { code: "missing_configuration", ok: false };
  }

  return {
    configuration: {
      publishableKey: publishableKey.trim(),
      url: url.trim()
    },
    ok: true
  };
}
