import { navigationDestinations } from "./navigation-destinations";

describe("mobile route structure", () => {
  it("declares every Phase 0.2 shell with a unique route", () => {
    expect(navigationDestinations.map(({ route }) => route)).toEqual([
      "/(auth)/login",
      "/select-event",
      "/(driver)/home",
      "/(client)/home",
      "/(coordinator)/overview",
      "/unauthorized",
      "/offline",
      "/upgrade-required"
    ]);

    expect(new Set(navigationDestinations.map(({ route }) => route)).size).toBe(
      navigationDestinations.length
    );
  });
});
