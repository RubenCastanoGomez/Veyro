import { darkTheme, lightTheme, resolveTheme } from "./tokens";

describe("mobile theme", () => {
  it("follows the system scheme and defaults to light", () => {
    expect(resolveTheme("dark")).toBe(darkTheme);
    expect(resolveTheme("light")).toBe(lightTheme);
    expect(resolveTheme(undefined)).toBe(lightTheme);
  });

  it("keeps touch-safe contrast tokens available in both themes", () => {
    expect(lightTheme.colors.primaryText).not.toBe(lightTheme.colors.primary);
    expect(darkTheme.colors.primaryText).not.toBe(darkTheme.colors.primary);
    expect(lightTheme.spacing.md).toBe(darkTheme.spacing.md);
  });
});
