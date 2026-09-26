import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import {
  getNextThemePreference,
  isThemePreference
} from "@/components/ui/theme-toggle";

describe("theme preference", () => {
  it("accepts supported theme values", () => {
    expect(isThemePreference("light")).toBe(true);
    expect(isThemePreference("dark")).toBe(true);
    expect(isThemePreference("system")).toBe(true);
    expect(isThemePreference("blue")).toBe(false);
  });

  it("toggles between explicit light and dark themes", () => {
    expect(getNextThemePreference("light")).toBe("dark");
    expect(getNextThemePreference("dark")).toBe("light");
    expect(getNextThemePreference("system")).toBe("dark");
  });

  it("keeps the first client render aligned with the server", () => {
    const source = readFileSync(
      join(process.cwd(), "src/components/ui/theme-toggle.tsx"),
      "utf8"
    );

    expect(source).toContain("useSyncExternalStore(");
    expect(source).toContain("getThemePreferenceServerSnapshot");
    expect(source).toContain("subscribeToThemePreference");
    expect(source).toContain('window.localStorage.getItem("veyro-theme")');
    expect(source).not.toContain('typeof window === "undefined"');
    expect(source).not.toContain("setPreference(");
  });
});
