import { describe, expect, it } from "vitest";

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
});
