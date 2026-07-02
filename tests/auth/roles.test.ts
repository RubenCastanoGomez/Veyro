import { describe, expect, it } from "vitest";

import { roleContent } from "@/components/layout/role-shell";
import { getDashboardPath, isAppRole } from "@/features/auth/roles";
import { resolveEffectiveRole } from "@/features/operations/role-utils";

describe("auth roles", () => {
  it("returns the dashboard path for each role", () => {
    expect(getDashboardPath("client")).toBe("/client/dashboard");
    expect(getDashboardPath("driver")).toBe("/driver/dashboard");
    expect(getDashboardPath("coordinator")).toBe("/coordinator/dashboard");
  });

  it("guards role values", () => {
    expect(isAppRole("client")).toBe(true);
    expect(isAppRole("driver")).toBe(true);
    expect(isAppRole("coordinator")).toBe(true);
    expect(isAppRole("admin")).toBe(false);
  });

  it("uses the highest event membership as the effective role", () => {
    expect(
      resolveEffectiveRole("client", [
        { eventId: "event-1", role: "driver" },
        { eventId: "event-2", role: "client" }
      ])
    ).toBe("driver");

    expect(
      resolveEffectiveRole("driver", [
        { eventId: "event-1", role: "coordinator" }
      ])
    ).toBe("coordinator");
  });

  it("keeps role navigation scoped", () => {
    expect(roleContent.coordinator.nav.map((item) => item.href)).toContain(
      "/coordinator/live-map"
    );
    expect(roleContent.coordinator.nav.map((item) => item.href)).toContain(
      "/coordinator/operations"
    );
    expect(roleContent.coordinator.nav.map((item) => item.href)).not.toContain(
      "/coordinator/events"
    );
    expect(roleContent.driver.nav.map((item) => item.href)).toContain(
      "/driver/transfers"
    );
    expect(roleContent.client.nav.map((item) => item.href)).not.toContain(
      "/coordinator/live-map"
    );
    expect(roleContent.driver.nav.map((item) => item.href)).not.toContain(
      "/coordinator/live-map"
    );
  });
});
