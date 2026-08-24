import { compareVersions, resolveVersionStatus } from "./version-policy";

describe("mobile version policy", () => {
  it("compares semantic numeric segments", () => {
    expect(compareVersions("1.10.0", "1.9.9")).toBe(1);
    expect(compareVersions("1.0", "1.0.0")).toBe(0);
    expect(compareVersions("0.9.9", "1.0.0")).toBe(-1);
  });

  it("requires an update only below the server minimum", () => {
    expect(resolveVersionStatus("1.1.0", "1.2.0", "1.4.0")).toBe(
      "upgrade_required"
    );
  });

  it("recommends an update between minimum and latest", () => {
    expect(resolveVersionStatus("1.2.0", "1.2.0", "1.4.0")).toBe("recommended");
  });

  it("continues normally without a configured policy", () => {
    expect(resolveVersionStatus("0.1.0", null, null)).toBe("supported");
  });
});
