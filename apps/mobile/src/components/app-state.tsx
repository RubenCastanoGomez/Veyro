import { ActivityIndicator, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { useMobileTheme } from "@mobile/theme";

import { AppButton } from "./app-button";
import { AppText } from "./app-text";

export function LoadingState({ label }: { label: string }) {
  const theme = useMobileTheme();
  return (
    <View accessibilityLiveRegion="polite" style={styles.state}>
      <ActivityIndicator color={theme.colors.primary} />
      <AppText tone="muted">{label}</AppText>
      <View
        importantForAccessibility="no-hide-descendants"
        style={styles.skeletons}
      >
        <Skeleton />
        <Skeleton width="65%" />
        <Skeleton />
      </View>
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
  const theme = useMobileTheme();
  return (
    <View accessibilityLiveRegion="polite" style={styles.state}>
      <Ionicons
        name="alert-circle-outline"
        size={28}
        color={theme.colors.danger}
        accessible={false}
      />
      <AppText tone="danger">{message}</AppText>
      {onRetry && retryLabel ? (
        <AppButton
          label={retryLabel}
          icon="refresh-outline"
          onPress={onRetry}
        />
      ) : null}
    </View>
  );
}

export function EmptyState({ message }: { message: string }) {
  const theme = useMobileTheme();
  return (
    <View style={styles.state}>
      <Ionicons
        name="file-tray-outline"
        size={28}
        color={theme.colors.textMuted}
        accessible={false}
      />
      <AppText tone="muted" style={{ textAlign: "center" }}>
        {message}
      </AppText>
    </View>
  );
}

export function Skeleton({ width = "100%" }: { width?: "100%" | "65%" }) {
  const theme = useMobileTheme();
  return (
    <View
      accessible={false}
      style={{
        width,
        height: 20,
        borderRadius: theme.radius.sm,
        backgroundColor: theme.colors.border
      }}
    />
  );
}

const styles = StyleSheet.create({
  state: {
    alignItems: "center",
    gap: 12,
    paddingVertical: 24,
    paddingHorizontal: 16
  },
  skeletons: { gap: 16, width: "100%", paddingTop: 16 }
});
