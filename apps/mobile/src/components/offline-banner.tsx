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
          borderColor: theme.colors.border,
          paddingBottom: Math.max(insets.bottom, theme.spacing.compact)
        }
      ]}
    >
      <AppText variant="secondary">{text("common.offline")}</AppText>
      <AppText tone="muted" variant="caption">
        {text("common.offlineDescription")}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    borderTopWidth: 1,
    gap: 2,
    padding: 12
  }
});
