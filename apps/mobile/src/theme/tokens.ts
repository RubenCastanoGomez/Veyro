import type { ColorSchemeName } from "react-native";

const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32
} as const;

const radius = {
  sm: 4,
  md: 6,
  lg: 8
} as const;

const typography = {
  body: 16,
  caption: 13,
  title: 24
} as const;

export const lightTheme = {
  mode: "light",
  colors: {
    background: "#F4F8FA",
    surface: "#FFFFFF",
    text: "#102326",
    textMuted: "#52666B",
    border: "#D5E1E3",
    primary: "#2563EB",
    primaryText: "#FFFFFF",
    accent: "#0F8F83",
    danger: "#B42318",
    warning: "#B54708",
    focus: "#4F7DFF"
  },
  radius,
  spacing,
  typography
} as const;

export const darkTheme = {
  mode: "dark",
  colors: {
    background: "#071316",
    surface: "#102126",
    text: "#F4FAFB",
    textMuted: "#A9BEC2",
    border: "#2A4146",
    primary: "#71A7FF",
    primaryText: "#071316",
    accent: "#43C7B9",
    danger: "#FF8B83",
    warning: "#FEC84B",
    focus: "#9DBDFF"
  },
  radius,
  spacing,
  typography
} as const;

export type MobileTheme = typeof lightTheme | typeof darkTheme;

export function resolveTheme(
  colorScheme: ColorSchemeName | null | undefined
): MobileTheme {
  return colorScheme === "dark" ? darkTheme : lightTheme;
}
