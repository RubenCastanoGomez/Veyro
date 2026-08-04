import { resolveBootstrapDestination } from "./bootstrap-route";

describe("resolveBootstrapDestination", () => {
  it.each([
    ["unauthenticated", null, "/(auth)/login"],
    ["selecting_event", null, "/select-event"],
    ["offline", null, "/offline"],
    ["unauthorized", null, "/unauthorized"],
    ["upgrade_required", null, "/upgrade-required"],
    ["ready", "client", "/(client)/home"],
    ["ready", "coordinator", "/(coordinator)/overview"],
    ["ready", "driver", "/(driver)/home"]
  ] as const)("routes %s/%s to %s", (state, role, destination) => {
    expect(resolveBootstrapDestination(state, role)).toBe(destination);
  });

  it.each([
    "error",
    "initializing",
    "loading_memberships",
    "loading_profile"
  ] as const)("keeps the bootstrap screen visible while %s", (state) => {
    expect(resolveBootstrapDestination(state, null)).toBeNull();
  });
});
