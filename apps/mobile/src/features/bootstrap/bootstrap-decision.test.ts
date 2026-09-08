import { resolveBootstrapState } from "./bootstrap-decision";

const readyInput = {
  authStatus: "authenticated" as const,
  eventStatus: "ready" as const,
  hasConfiguration: true,
  networkStatus: "online" as const,
  role: "driver" as const,
  upgradeStatus: "supported" as const
};

describe("bootstrap decision", () => {
  it.each([
    [{ ...readyInput, hasConfiguration: false }, "missing_configuration"],
    [
      { ...readyInput, upgradeStatus: "upgrade_required" as const },
      "upgrade_required"
    ],
    [{ ...readyInput, upgradeStatus: "resolving" as const }, "initializing"],
    [{ ...readyInput, authStatus: "initializing" as const }, "initializing"],
    [
      { ...readyInput, authStatus: "unauthenticated" as const },
      "unauthenticated"
    ],
    [{ ...readyInput, networkStatus: "offline" as const }, "offline"],
    [
      { ...readyInput, eventStatus: "loading_profile" as const },
      "loading_profile"
    ],
    [
      { ...readyInput, eventStatus: "loading_memberships" as const },
      "loading_memberships"
    ],
    [
      { ...readyInput, eventStatus: "selecting_event" as const },
      "selecting_event"
    ],
    [{ ...readyInput, eventStatus: "unauthorized" as const }, "unauthorized"],
    [readyInput, "ready"]
  ])("resolves %o as %s", (input, expected) => {
    expect(resolveBootstrapState(input)).toBe(expected);
  });

  it("does not trust an offline stored session", () => {
    expect(
      resolveBootstrapState({
        ...readyInput,
        networkStatus: "offline"
      })
    ).toBe("offline");
  });
});
