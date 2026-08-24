import { ActivityIndicator, StyleSheet, View } from "react-native";

import { useMobileTheme } from "@mobile/theme";

import { AppButton } from "./app-button";
import { AppText } from "./app-text";

export function LoadingState({ label }: { label: string }) {
  const theme = useMobileTheme();
  return (
    <View accessibilityLiveRegion="polite" style={styles.state}>
      <ActivityIndicator color={theme.colors.primary} />
      <AppText tone="muted">{label}</AppText>
    </View>
  );
}

export function ErrorState({
  message,
  onRetry,
  retryLabel
}: {
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
}) {
  return (
    <View accessibilityLiveRegion="polite" style={styles.state}>
      <AppText tone="danger">{message}</AppText>
      {onRetry && retryLabel ? (
        <AppButton label={retryLabel} onPress={onRetry} />
      ) : null}
    </View>
  );
}

export function EmptyState({ message }: { message: string }) {
  return (
    <View style={styles.state}>
      <AppText tone="muted">{message}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  state: { alignItems: "center", gap: 12, paddingVertical: 24 }
});
