import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useMobileI18n } from "@mobile/features/i18n";
import { useNetwork } from "@mobile/features/network";
import { useMobileTheme } from "@mobile/theme";

import { AppText } from "./app-text";

export function OfflineBanner() {
  const insets = useSafeAreaInsets();
  const { text } = useMobileI18n();
  const network = useNetwork();
  const theme = useMobileTheme();

  if (network.status !== "offline") return null;

  return (
    <View
      accessibilityLiveRegion="polite"
      pointerEvents="none"
      style={[
        styles.banner,
        {
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.warning,
          borderRadius: theme.radius.md,
          left: theme.spacing.md,
          right: theme.spacing.md,
          top: insets.top + theme.spacing.sm
        }
      ]}
    >
      <AppText>{text("common.offline")}</AppText>
      <AppText tone="muted" variant="caption">
        {text("common.offlineDescription")}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    borderWidth: 1,
    elevation: 4,
    gap: 2,
    padding: 12,
    position: "absolute",
    shadowColor: "#000000",
    shadowOffset: { height: 2, width: 0 },
    shadowOpacity: 0.18,
    shadowRadius: 8,
    zIndex: 100
  }
});
