import "react-native-url-polyfill/auto";

import {
  createClient,
  processLock,
  type SupabaseClient
} from "@supabase/supabase-js";

import type { Database } from "@veyro/database-types";

import { secureStorage, type SecureStorage } from "@mobile/storage";

import {
  resolveSupabaseConfiguration,
  type MobileSupabaseConfiguration
} from "./config";

export const MOBILE_AUTH_STORAGE_KEY = "veyro.auth.session.v1";

export class SupabaseConfigurationError extends Error {
  constructor() {
    super("Mobile Supabase configuration is incomplete.");
    this.name = "SupabaseConfigurationError";
  }
}

export function createMobileSupabaseClient(
  configuration: MobileSupabaseConfiguration,
  storage: SecureStorage = secureStorage
) {
  return createClient<Database>(
    configuration.url,
    configuration.publishableKey,
    {
      auth: {
        autoRefreshToken: true,
        detectSessionInUrl: false,
        flowType: "pkce",
        lock: processLock,
        persistSession: true,
        storage,
        storageKey: MOBILE_AUTH_STORAGE_KEY
      },
      global: {
        headers: {
          "X-Client-Info": "veyro-mobile"
        }
      }
    }
  );
}

let client: SupabaseClient<Database> | null = null;

export function getSupabaseClient(): SupabaseClient<Database> {
  if (client) {
    return client;
  }

  const configuration = resolveSupabaseConfiguration();

  if (!configuration.ok) {
    throw new SupabaseConfigurationError();
  }

  client = createMobileSupabaseClient(configuration.configuration);
  return client;
}

export function resetSupabaseClientForTests() {
  client = null;
}
