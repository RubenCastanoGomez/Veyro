import { Ionicons } from "@expo/vector-icons";
import type { ComponentProps } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  type PressableProps
} from "react-native";

import { AppText } from "./app-text";
import { useMobileTheme } from "@mobile/theme";

type AppButtonProps = PressableProps & {
  label: string;
  variant?: "danger" | "primary" | "secondary" | "tertiary";
  icon?: ComponentProps<typeof Ionicons>["name"];
  loading?: boolean;
};

export function AppButton({
  label,
  icon,
  loading = false,
  style,
  variant = "secondary",
  ...props
}: AppButtonProps) {
  const theme = useMobileTheme();
  const isPrimary = variant === "primary";
  const isDanger = variant === "danger";
  const backgroundColor = isPrimary
    ? theme.colors.primary
    : isDanger
      ? theme.colors.dangerSoft
      : variant === "tertiary"
        ? "transparent"
        : theme.colors.surface;
  const color = isPrimary
    ? theme.colors.primaryText
    : isDanger
      ? theme.colors.danger
      : theme.colors.primary;

  return (
    <Pressable
      accessibilityRole="button"
      {...props}
      accessibilityLabel={props.accessibilityLabel ?? label}
      disabled={props.disabled || loading}
      accessibilityState={{
        ...props.accessibilityState,
        disabled: Boolean(props.disabled || loading),
        busy: loading
      }}
      style={(state) => [
        styles.button,
        {
          backgroundColor:
            state.pressed && isPrimary
              ? theme.colors.primaryPressed
              : backgroundColor,
          borderColor:
            variant === "secondary" ? theme.colors.border : "transparent",
          borderRadius: theme.radius.md,
          minHeight: theme.controls.height,
          opacity: props.disabled || loading ? 0.5 : state.pressed ? 0.72 : 1
        },
        typeof style === "function" ? style(state) : style
      ]}
    >
      {loading ? (
        <ActivityIndicator color={color} />
      ) : icon ? (
        <Ionicons name={icon} size={20} color={color} accessible={false} />
      ) : null}
      <AppText
        variant="button"
        style={[
          styles.label,
          {
            color
          }
        ]}
      >
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: "center",
    flexDirection: "row",
    gap: 8,
    borderWidth: 1,
    justifyContent: "center",
    paddingHorizontal: 16,
    paddingVertical: 12
  },
  label: {
    textAlign: "center"
  }
});
