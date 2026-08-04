import { Pressable, StyleSheet, type PressableProps } from "react-native";

import { AppText } from "./app-text";
import { useMobileTheme } from "@mobile/theme";

type AppButtonProps = PressableProps & {
  label: string;
  variant?: "primary" | "secondary";
};

export function AppButton({
  label,
  style,
  variant = "secondary",
  ...props
}: AppButtonProps) {
  const theme = useMobileTheme();
  const isPrimary = variant === "primary";

  return (
    <Pressable
      accessibilityRole="button"
      {...props}
      style={(state) => [
        styles.button,
        {
          backgroundColor: isPrimary
            ? theme.colors.primary
            : theme.colors.surface,
          borderColor: isPrimary ? theme.colors.primary : theme.colors.border,
          borderRadius: theme.radius.lg,
          opacity: props.disabled ? 0.5 : state.pressed ? 0.72 : 1
        },
        typeof style === "function" ? style(state) : style
      ]}
    >
      <AppText
        style={[
          styles.label,
          { color: isPrimary ? theme.colors.primaryText : theme.colors.text }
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
    borderWidth: 1,
    justifyContent: "center",
    minHeight: 48,
    paddingHorizontal: 16
  },
  label: {
    fontWeight: "600"
  }
});
