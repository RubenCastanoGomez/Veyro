import { StyleSheet, View } from "react-native";

import { useMobileTheme } from "@mobile/theme";
import { getStatusTone, type StatusTone } from "@mobile/theme/status";

import { AppText } from "./app-text";

export function StatusBadge({
  label,
  status,
  tone
}: {
  label: string;
  status?: string;
  tone?: StatusTone;
}) {
  const theme = useMobileTheme();
  const semanticTone = status ? getStatusTone(status) : (tone ?? "neutral");
  const color =
    semanticTone === "danger"
      ? theme.colors.danger
      : semanticTone === "positive"
        ? theme.colors.accent
        : semanticTone === "warning"
          ? theme.colors.warning
          : semanticTone === "info"
            ? theme.colors.primary
            : theme.colors.textMuted;
  const backgroundColor =
    semanticTone === "danger"
      ? theme.colors.dangerSoft
      : semanticTone === "positive"
        ? theme.colors.successSoft
        : semanticTone === "warning"
          ? theme.colors.warningSoft
          : semanticTone === "info"
            ? theme.colors.primarySoft
            : theme.colors.background;
  return (
    <View
      accessibilityLabel={label}
      style={[styles.badge, { backgroundColor }]}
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
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4
  }
});
