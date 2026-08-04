import { applyRecoveryLink, parseRecoveryLink } from "./auth-deep-link";

describe("recovery deep links", () => {
  it("accepts only the configured scheme and recovery route", () => {
    expect(
      parseRecoveryLink("veyro-dev://recovery?code=secure-code", "veyro-dev")
    ).toEqual({ code: "secure-code", type: "pkce" });
    expect(
      parseRecoveryLink("another-app://recovery?code=secure-code", "veyro-dev")
    ).toBeNull();
    expect(
      parseRecoveryLink("veyro-dev://driver?code=secure-code", "veyro-dev")
    ).toBeNull();
  });

  it("supports the legacy token callback without exposing it", () => {
    expect(
      parseRecoveryLink(
        "veyro-dev://recovery#access_token=access&refresh_token=refresh",
        "veyro-dev"
      )
    ).toEqual({
      accessToken: "access",
      refreshToken: "refresh",
      type: "tokens"
    });
  });

  it("applies PKCE and token callbacks through Supabase Auth", async () => {
    const exchangeCodeForSession = jest.fn(async () => ({ error: null }));
    const setSession = jest.fn(async () => ({ error: null }));
    const client = {
      auth: { exchangeCodeForSession, setSession }
    };

    await expect(
      applyRecoveryLink(client as never, { code: "secure-code", type: "pkce" })
    ).resolves.toBe(true);
    await expect(
      applyRecoveryLink(client as never, {
        accessToken: "access",
        refreshToken: "refresh",
        type: "tokens"
      })
    ).resolves.toBe(true);
    expect(exchangeCodeForSession).toHaveBeenCalledWith("secure-code");
    expect(setSession).toHaveBeenCalledWith({
      access_token: "access",
      refresh_token: "refresh"
    });
  });
});
