import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";

import { useMobileI18n } from "@mobile/features/i18n";
import { useMobileTheme } from "@mobile/theme";

import { AppButton } from "./app-button";
import { AppCard } from "./app-card";
import { AppText } from "./app-text";

export type AppSelectOption<T extends string> = { label: string; value: T };

export function AppSelect<T extends string>({
  disabled,
  label,
  onValueChange,
  options,
  placeholder,
  value
}: {
  disabled?: boolean;
  label: string;
  onValueChange: (value: T) => void;
  options: AppSelectOption<T>[];
  placeholder: string;
  value: T | "";
}) {
  const { text } = useMobileI18n();
  const theme = useMobileTheme();
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.value === value);

  return (
    <View style={styles.field}>
      <AppText>{label}</AppText>
      <Pressable
        accessibilityLabel={label}
        accessibilityRole="button"
        accessibilityState={{ disabled, expanded: open }}
        disabled={disabled}
        onPress={() => setOpen(true)}
        style={({ pressed }) => [
          styles.trigger,
          {
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.border,
            borderRadius: theme.radius.md,
            opacity: disabled ? 0.5 : pressed ? 0.72 : 1
          }
        ]}
      >
        <AppText tone={selected ? "default" : "muted"}>
          {selected?.label ?? placeholder}
        </AppText>
        <Ionicons
          color={theme.colors.textMuted}
          name="chevron-down"
          size={20}
        />
      </Pressable>
      <Modal
        animationType="fade"
        onRequestClose={() => setOpen(false)}
        transparent
        visible={open}
      >
        <View style={styles.backdrop}>
          <AppCard style={styles.sheet}>
            <AppText variant="title">{label}</AppText>
            <ScrollView contentContainerStyle={styles.options}>
              {options.map((option) => (
                <AppButton
                  key={option.value}
                  accessibilityState={{ selected: option.value === value }}
                  label={option.label}
                  onPress={() => {
                    onValueChange(option.value);
                    setOpen(false);
                  }}
                  variant={option.value === value ? "primary" : "secondary"}
                />
              ))}
            </ScrollView>
            <AppButton
              label={text("common.cancel")}
              onPress={() => setOpen(false)}
            />
          </AppCard>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    backgroundColor: "rgba(0,0,0,0.55)",
    flex: 1,
    justifyContent: "center",
    padding: 24
  },
  field: { gap: 6 },
  options: { gap: 8 },
  sheet: { maxHeight: "82%" },
  trigger: {
    alignItems: "center",
    borderWidth: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    minHeight: 48,
    paddingHorizontal: 12
  }
});
