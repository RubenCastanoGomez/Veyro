import { StyleSheet, View } from "react-native";

import { AppText } from "./app-text";

export function AppHeader({
  subtitle,
  title
}: {
  subtitle?: string | null;
  title: string;
}) {
  return (
    <View accessibilityRole="header" style={styles.header}>
      <AppText variant="title">{title}</AppText>
      {subtitle ? <AppText tone="muted">{subtitle}</AppText> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { gap: 4 }
});
