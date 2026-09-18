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

  it("shares the approved brand identity without replacing status colors", () => {
    expect(lightTheme.colors.brand).toBe("#0A2342");
    expect(lightTheme.colors.brandDeep).toBe("#04162B");
    expect(lightTheme.colors.brandForeground).toBe("#F7F4EC");
    expect(lightTheme.colors.brandAccent).toBe("#2F7FD9");
    expect(lightTheme.colors.success).not.toBe(lightTheme.colors.brand);
    expect(lightTheme.colors.warning).not.toBe(lightTheme.colors.brand);
    expect(lightTheme.colors.danger).not.toBe(lightTheme.colors.brand);
  });

  it.each([lightTheme, darkTheme])(
    "keeps $mode text and actions readable",
    (theme) => {
      const pairs = [
        [theme.colors.text, theme.colors.background],
        [theme.colors.textMuted, theme.colors.surface],
        [theme.colors.primaryText, theme.colors.primary],
        [theme.colors.warning, theme.colors.warningSoft],
        [theme.colors.danger, theme.colors.dangerSoft],
        [theme.colors.success, theme.colors.successSoft]
      ];
      for (const [foreground, background] of pairs) {
        const values = [luminance(foreground), luminance(background)].sort(
          (a, b) => b - a
        );
        expect((values[0] + 0.05) / (values[1] + 0.05)).toBeGreaterThanOrEqual(
          4.5
        );
      }
      expect(theme.controls.icon).toBeGreaterThanOrEqual(48);
      expect(theme.controls.height).toBeGreaterThanOrEqual(48);
      expect(theme.colors.background).not.toBe(theme.colors.surface);
    }
  );
});

function luminance(hex: string) {
  const components = [1, 3, 5].map((offset) => {
    const value = parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return (
    components[0] * 0.2126 + components[1] * 0.7152 + components[2] * 0.0722
  );
}
