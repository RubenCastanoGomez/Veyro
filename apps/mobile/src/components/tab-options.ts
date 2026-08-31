import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useMobileTheme } from "@mobile/theme";

export function useTabOptions() {
  const theme = useMobileTheme();
  const insets = useSafeAreaInsets();
  return {
    headerShown: false,
    tabBarHideOnKeyboard: true,
    tabBarActiveTintColor: theme.colors.primary,
    tabBarInactiveTintColor: theme.colors.textMuted,
    tabBarStyle: {
      backgroundColor: theme.colors.surface,
      borderTopColor: theme.colors.border,
      height: theme.controls.tab + insets.bottom,
      paddingTop: theme.spacing.sm,
      paddingBottom: Math.max(insets.bottom, theme.spacing.sm),
      elevation: 0
    },
    tabBarLabelStyle: {
      fontSize: 11,
      fontWeight: "600" as const,
      letterSpacing: 0
    },
    sceneStyle: { backgroundColor: theme.colors.background }
  };
}
