import type { ColorSchemeName } from "react-native";

export const spacing = {
  xs: 4,
  sm: 8,
  compact: 12,
  md: 16,
  comfortable: 20,
  lg: 24,
  xl: 32,
  xxl: 40,
  xxxl: 48
} as const;

const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  sheet: 24
} as const;

const typography = {
  largeTitle: { fontSize: 32, lineHeight: 40, fontWeight: "700" },
  title: { fontSize: 26, lineHeight: 34, fontWeight: "700" },
  section: { fontSize: 18, lineHeight: 26, fontWeight: "600" },
  cardTitle: { fontSize: 18, lineHeight: 26, fontWeight: "600" },
  body: { fontSize: 16, lineHeight: 24, fontWeight: "400" },
  bodyStrong: { fontSize: 16, lineHeight: 24, fontWeight: "600" },
  secondary: { fontSize: 14, lineHeight: 21, fontWeight: "400" },
  caption: { fontSize: 12, lineHeight: 18, fontWeight: "500" },
  button: { fontSize: 15, lineHeight: 22, fontWeight: "600" },
  metric: { fontSize: 30, lineHeight: 38, fontWeight: "700" }
} as const;

const controls = { height: 52, icon: 48, tab: 60, contentWidth: 720 } as const;
export const motion = { short: 160, medium: 250, long: 350 } as const;

export const lightTheme = {
  mode: "light",
  colors: {
    background: "#F5F6F8",
    surface: "#FFFFFF",
    surfaceElevated: "#FFFFFF",
    text: "#18212F",
    textSecondary: "#465468",
    textMuted: "#637084",
    border: "#E2E6EC",
    primary: "#1557E8",
    primaryPressed: "#1046BB",
    primarySoft: "#EDF3FF",
    primaryText: "#FFFFFF",
    accent: "#147D50",
    success: "#147D50",
    successSoft: "#EAF7EF",
    danger: "#BD313B",
    dangerSoft: "#FCEDEF",
    warning: "#946000",
    warningSoft: "#FFF5DC",
    offline: "#637084",
    focus: "#1557E8",
    backdrop: "rgba(12,18,28,0.38)",
    mapRoute: "#1557E8",
    mapPickup: "#168353",
    mapDestination: "#BD313B",
    mapHalo: "#FFFFFF"
  },
  controls,
  shadow: {
    shadowColor: "#18212F",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.045,
    shadowRadius: 12,
    elevation: 1
  },
  radius,
  spacing,
  typography
} as const;

export const darkTheme = {
  mode: "dark",
  colors: {
    background: "#111418",
    surface: "#1B2027",
    surfaceElevated: "#252C35",
    text: "#F3F5F8",
    textSecondary: "#CBD2DD",
    textMuted: "#9AA8BB",
    border: "#343D49",
    primary: "#8BB4FF",
    primaryPressed: "#ACC9FF",
    primarySoft: "#23334F",
    primaryText: "#102345",
    accent: "#75D5A3",
    success: "#75D5A3",
    successSoft: "#203A2D",
    danger: "#FFA3AA",
    dangerSoft: "#42292E",
    warning: "#F3CD75",
    warningSoft: "#3B3423",
    offline: "#9AA8BB",
    focus: "#8BB4FF",
    backdrop: "rgba(0,0,0,0.62)",
    mapRoute: "#1557E8",
    mapPickup: "#168353",
    mapDestination: "#BD313B",
    mapHalo: "#FFFFFF"
  },
  controls,
  shadow: {
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0,
    shadowRadius: 0,
    elevation: 0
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
