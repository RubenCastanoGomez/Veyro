import { resolveNetworkStatus } from "./network-provider";

describe("network status", () => {
  it("distinguishes offline, online and unknown states", () => {
    expect(resolveNetworkStatus(false, null)).toBe("offline");
    expect(resolveNetworkStatus(true, false)).toBe("offline");
    expect(resolveNetworkStatus(true, null)).toBe("online");
    expect(resolveNetworkStatus(null, null)).toBe("unknown");
  });
});
