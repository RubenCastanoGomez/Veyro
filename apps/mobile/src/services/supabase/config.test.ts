import { resolvePublicConfig } from "@mobile/config";

import { resolveSupabaseConfiguration } from "./config";

describe("mobile Supabase configuration", () => {
  it("accepts a public project URL and publishable key", () => {
    expect(
      resolveSupabaseConfiguration(
        "https://example-project.supabase.co",
        "public-key"
      )
    ).toEqual({
      configuration: {
        publishableKey: "public-key",
        url: "https://example-project.supabase.co"
      },
      ok: true
    });
  });

  it("rejects missing or malformed values", () => {
    expect(resolveSupabaseConfiguration("", "")).toEqual({
      code: "missing_configuration",
      ok: false
    });
    expect(
      resolveSupabaseConfiguration(
        "http://example.test",
        "public-key",
        "production"
      )
    ).toEqual({ code: "missing_configuration", ok: false });
  });

  it("allows an HTTP local Supabase instance only in development", () => {
    expect(
      resolveSupabaseConfiguration(
        "http://localhost:54321",
        "public-key",
        "development"
      ).ok
    ).toBe(true);
    expect(
      resolveSupabaseConfiguration(
        "http://localhost:54321",
        "public-key",
        "production"
      ).ok
    ).toBe(false);
  });

  it("uses safe defaults when Expo extra is absent", () => {
    expect(resolvePublicConfig(undefined, {})).toMatchObject({
      appEnvironment: "development",
      appScheme: "veyro-dev",
      supabasePublishableKey: "",
      supabaseUrl: ""
    });
  });

  it("reads service configuration from public Expo variables, not native extra", () => {
    expect(
      resolvePublicConfig(
        {
          apiBaseUrl: "https://ignored.example.test",
          supabasePublishableKey: "ignored-key",
          supabaseUrl: "https://ignored.supabase.co"
        },
        {
          EXPO_PUBLIC_API_BASE_URL: "https://api.example.test",
          EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "public-key",
          EXPO_PUBLIC_SUPABASE_URL: "https://example.supabase.co"
        }
      )
    ).toMatchObject({
      apiBaseUrl: "https://api.example.test",
      supabasePublishableKey: "public-key",
      supabaseUrl: "https://example.supabase.co"
    });
  });
});
