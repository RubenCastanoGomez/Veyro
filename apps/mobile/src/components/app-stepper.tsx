import { Ionicons } from "@expo/vector-icons";
import { Pressable, StyleSheet, View } from "react-native";

import { useMobileTheme } from "@mobile/theme";
import { useMobileI18n } from "@mobile/features/i18n";

import { AppText } from "./app-text";

export function AppStepper({
  label,
  max,
  min = 0,
  onChange,
  value
}: {
  label: string;
  max: number;
  min?: number;
  onChange: (value: number) => void;
  value: number;
}) {
  const { text } = useMobileI18n();
  const decrementDisabled = value - 1 < min;
  const incrementDisabled = value + 1 > max;
  return (
    <View style={styles.field}>
      <AppText variant="secondary">{label}</AppText>
      <View style={styles.row}>
        <AppStepperButton
          disabled={decrementDisabled}
          label={text("common.decrease", { label })}
          name="remove"
          onPress={() => onChange(value - 1)}
        />
        <AppText accessibilityLiveRegion="polite" style={styles.value}>
          {String(value)}
        </AppText>
        <AppStepperButton
          disabled={incrementDisabled}
          label={text("common.increase", { label })}
          name="add"
          onPress={() => onChange(value + 1)}
        />
      </View>
    </View>
  );
}

function AppStepperButton({
  disabled,
  label: accessibilityLabel,
  name,
  onPress
}: {
  disabled: boolean;
  label: string;
  name: "add" | "remove";
  onPress: () => void;
}) {
  const theme = useMobileTheme();
  return (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.control,
        {
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.border,
          borderRadius: theme.radius.md,
          height: theme.controls.icon,
          width: theme.controls.icon,
          opacity: disabled ? 0.4 : pressed ? 0.72 : 1
        }
      ]}
    >
      <Ionicons color={theme.colors.text} name={name} size={22} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  control: {
    alignItems: "center",
    borderWidth: 1,
    justifyContent: "center"
  },
  field: { gap: 6 },
  row: { alignItems: "center", flexDirection: "row", gap: 12 },
  value: { minWidth: 48, textAlign: "center" }
});
