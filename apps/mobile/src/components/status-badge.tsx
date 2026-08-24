import { StyleSheet, View } from "react-native";

import { useMobileTheme } from "@mobile/theme";

import { AppText } from "./app-text";

export function StatusBadge({
  label,
  tone = "neutral"
}: {
  label: string;
  tone?: "danger" | "neutral" | "positive" | "warning";
}) {
  const theme = useMobileTheme();
  const color =
    tone === "danger"
      ? theme.colors.danger
      : tone === "positive"
        ? theme.colors.accent
        : tone === "warning"
          ? theme.colors.warning
          : theme.colors.textMuted;
  return (
    <View
      accessibilityLabel={label}
      style={[styles.badge, { borderColor: color }]}
    >
      <AppText style={{ color }} variant="caption">
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: "flex-start",
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4
  }
});
