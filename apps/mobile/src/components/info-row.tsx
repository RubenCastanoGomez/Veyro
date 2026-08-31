import { Ionicons } from "@expo/vector-icons";
import type { ComponentProps, PropsWithChildren } from "react";
import { StyleSheet, View } from "react-native";

import { useMobileTheme } from "@mobile/theme";

import { AppText } from "./app-text";

export function InfoRow({
  icon,
  label,
  value
}: {
  icon?: ComponentProps<typeof Ionicons>["name"];
  label: string;
  value: string;
}) {
  const theme = useMobileTheme();
  return (
    <View style={styles.row}>
      {icon ? (
        <Ionicons
          name={icon}
          size={18}
          color={theme.colors.textMuted}
          accessible={false}
        />
      ) : null}
      <AppText tone="muted" variant="secondary" style={styles.label}>
        {label}
      </AppText>
      <AppText variant="secondary" style={styles.value}>
        {value}
      </AppText>
    </View>
  );
}

export function Section({
  title,
  children
}: PropsWithChildren<{ title: string }>) {
  return (
    <View style={styles.section}>
      <AppText accessibilityRole="header" variant="section">
        {title}
      </AppText>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  label: { flex: 1 },
  value: { flex: 1, textAlign: "right" },
  section: { gap: 12 }
});
