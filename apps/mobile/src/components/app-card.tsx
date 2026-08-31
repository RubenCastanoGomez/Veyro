import type { PropsWithChildren } from "react";
import { StyleSheet, View, type ViewProps } from "react-native";

import { useMobileTheme } from "@mobile/theme";

export function AppCard({
  children,
  style,
  ...props
}: PropsWithChildren<ViewProps>) {
  const theme = useMobileTheme();

  return (
    <View
      {...props}
      style={[
        styles.card,
        theme.shadow,
        {
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.border,
          borderRadius: theme.radius.lg
        },
        style
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 12,
    padding: 16
  }
});
