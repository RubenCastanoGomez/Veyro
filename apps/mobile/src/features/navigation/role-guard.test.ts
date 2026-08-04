import { resolveRoleAccess } from "./role-guard";

const readyDriver = {
  authStatus: "authenticated" as const,
  eventStatus: "ready" as const,
  selectedRole: "driver" as const,
  targetRole: "driver" as const
};

describe("role route guards", () => {
  it("allows only the role derived from the active membership", () => {
    expect(resolveRoleAccess(readyDriver)).toBe("allow");
    expect(
      resolveRoleAccess({ ...readyDriver, targetRole: "coordinator" })
    ).toBe("unauthorized");
    expect(resolveRoleAccess({ ...readyDriver, targetRole: "client" })).toBe(
      "unauthorized"
    );
  });

  it("blocks deep links without a valid session or active event", () => {
    expect(
      resolveRoleAccess({
        ...readyDriver,
        authStatus: "unauthenticated"
      })
    ).toBe("login");
    expect(
      resolveRoleAccess({
        ...readyDriver,
        eventStatus: "selecting_event",
        selectedRole: null
      })
    ).toBe("select_event");
  });

  it("routes initialization and offline states safely", () => {
    expect(
      resolveRoleAccess({ ...readyDriver, authStatus: "initializing" })
    ).toBe("bootstrap");
    expect(resolveRoleAccess({ ...readyDriver, eventStatus: "offline" })).toBe(
      "offline"
    );
  });
});
