import { Ionicons } from "@expo/vector-icons";
import type { ComponentProps } from "react";
import { Pressable, type PressableProps } from "react-native";

import { useMobileTheme } from "@mobile/theme";

export function IconButton({
  icon,
  label,
  style,
  ...props
}: PressableProps & {
  icon: ComponentProps<typeof Ionicons>["name"];
  label: string;
}) {
  const theme = useMobileTheme();
  return (
    <Pressable
      {...props}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: Boolean(props.disabled) }}
      style={(state) => [
        {
          width: theme.controls.icon,
          height: theme.controls.icon,
          alignItems: "center",
          justifyContent: "center",
          borderRadius: theme.radius.md,
          backgroundColor: state.pressed
            ? theme.colors.primarySoft
            : theme.colors.surfaceElevated,
          opacity: props.disabled ? 0.45 : 1
        },
        theme.shadow,
        typeof style === "function" ? style(state) : style
      ]}
    >
      <Ionicons
        name={icon}
        size={22}
        color={theme.colors.primary}
        accessible={false}
      />
    </Pressable>
  );
}
