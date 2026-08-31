import type { PropsWithChildren } from "react";
import { StyleSheet, Text, type TextProps } from "react-native";

import { useMobileTheme, type MobileTheme } from "@mobile/theme";

type AppTextProps = PropsWithChildren<
  TextProps & {
    tone?: "default" | "muted" | "danger";
    variant?: keyof MobileTheme["typography"];
  }
>;

export function AppText({
  children,
  style,
  tone = "default",
  variant = "body",
  ...props
}: AppTextProps) {
  const theme = useMobileTheme();
  const color =
    tone === "muted"
      ? theme.colors.textMuted
      : tone === "danger"
        ? theme.colors.danger
        : theme.colors.text;

  return (
    <Text
      {...props}
      style={[
        styles.base,
        {
          color,
          ...theme.typography[variant]
        },
        style
      ]}
    >
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  base: {
    letterSpacing: 0,
    flexShrink: 1
  }
});
