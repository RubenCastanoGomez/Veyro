import { StyleSheet, View } from "react-native";

import { AppText } from "./app-text";
import { IconButton } from "./icon-button";

export function AppHeader({
  subtitle,
  onBack,
  backLabel,
  title
}: {
  subtitle?: string | null;
  title: string;
  onBack?: () => void;
  backLabel?: string;
}) {
  return (
    <View style={styles.row}>
      {onBack && backLabel ? (
        <IconButton icon="arrow-back" label={backLabel} onPress={onBack} />
      ) : null}
      <View accessibilityRole="header" style={styles.header}>
        <AppText variant="title">{title}</AppText>
        {subtitle ? (
          <AppText tone="muted" variant="secondary">
            {subtitle}
          </AppText>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { gap: 4, flex: 1, minWidth: 0 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 8
  }
});
