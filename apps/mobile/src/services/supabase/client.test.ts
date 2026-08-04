import { createMobileSupabaseClient } from "./client";

const mockCreateClient: jest.Mock = jest.fn(() => ({ id: "client" }));

jest.mock("@supabase/supabase-js", () => ({
  createClient: (...args: unknown[]) => mockCreateClient(...args),
  processLock: jest.fn()
}));

describe("mobile Supabase client", () => {
  it("enables secure persisted React Native auth", () => {
    const storage = {
      getItem: jest.fn(),
      removeItem: jest.fn(),
      setItem: jest.fn()
    };

    createMobileSupabaseClient(
      {
        publishableKey: "public-key",
        url: "https://example-project.supabase.co"
      },
      storage
    );

    expect(mockCreateClient).toHaveBeenCalledTimes(1);
    expect(mockCreateClient).toHaveBeenCalledWith(
      "https://example-project.supabase.co",
      "public-key",
      expect.objectContaining({
        auth: expect.objectContaining({
          autoRefreshToken: true,
          detectSessionInUrl: false,
          flowType: "pkce",
          persistSession: true,
          storage,
          storageKey: "veyro.auth.session.v1"
        })
      })
    );
  });
});
