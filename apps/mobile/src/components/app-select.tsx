import { Ionicons } from "@expo/vector-icons";
import type { ComponentProps } from "react";
import { useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useMobileI18n } from "@mobile/features/i18n";
import { useMobileTheme } from "@mobile/theme";

import { AppButton } from "./app-button";
import { AppCard } from "./app-card";
import { AppText } from "./app-text";

export type AppSelectOption<T extends string> = {
  description?: string;
  label: string;
  value: T;
};

export function AppSelect<T extends string>({
  disabled,
  icon,
  label,
  onValueChange,
  options,
  placeholder,
  value
}: {
  disabled?: boolean;
  icon?: ComponentProps<typeof Ionicons>["name"];
  label: string;
  onValueChange: (value: T) => void;
  options: AppSelectOption<T>[];
  placeholder: string;
  value: T | "";
}) {
  const { text } = useMobileI18n();
  const theme = useMobileTheme();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.value === value);

  return (
    <View style={styles.field}>
      <AppText variant="secondary">{label}</AppText>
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
        {icon ? (
          <Ionicons
            accessible={false}
            color={theme.colors.primary}
            name={icon}
            size={20}
          />
        ) : null}
        <AppText
          style={{ flex: 1, minWidth: 0 }}
          tone={selected ? "default" : "muted"}
        >
          {selected?.label ?? placeholder}
        </AppText>
        <Ionicons
          color={theme.colors.textMuted}
          name="chevron-down"
          size={20}
        />
      </Pressable>
      <Modal
        animationType="none"
        onRequestClose={() => setOpen(false)}
        transparent
        visible={open}
      >
        <View
          style={[styles.backdrop, { backgroundColor: theme.colors.backdrop }]}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            accessibilityRole="button"
            accessibilityLabel={text("common.cancel")}
            onPress={() => setOpen(false)}
          />
          <AppCard
            accessibilityViewIsModal
            style={[
              styles.sheet,
              {
                paddingBottom: Math.max(insets.bottom, 24),
                borderRadius: theme.radius.sheet
              }
            ]}
          >
            <AppText variant="section">{label}</AppText>
            <ScrollView contentContainerStyle={styles.options}>
              {options.map((option) => (
                <Pressable
                  key={option.value}
                  accessibilityRole="button"
                  accessibilityLabel={option.label}
                  accessibilityState={{ selected: option.value === value }}
                  onPress={() => {
                    onValueChange(option.value);
                    setOpen(false);
                  }}
                  style={({ pressed }) => [
                    styles.option,
                    {
                      backgroundColor:
                        pressed || option.value === value
                          ? theme.colors.primarySoft
                          : theme.colors.surface,
                      borderBottomColor: theme.colors.border,
                      borderRadius: theme.radius.sm
                    }
                  ]}
                >
                  <View style={styles.optionText}>
                    <AppText variant="bodyStrong">{option.label}</AppText>
                    {option.description ? (
                      <AppText tone="muted" variant="secondary">
                        {option.description}
                      </AppText>
                    ) : null}
                  </View>
                  {option.value === value ? (
                    <Ionicons
                      name="checkmark-outline"
                      size={22}
                      color={theme.colors.primary}
                    />
                  ) : null}
                </Pressable>
              ))}
            </ScrollView>
            <AppButton
              label={text("common.cancel")}
              onPress={() => setOpen(false)}
              variant="tertiary"
            />
          </AppCard>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: "flex-end",
    padding: 12
  },
  field: { gap: 6 },
  options: { gap: 4 },
  option: {
    minHeight: 64,
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth
  },
  optionText: { flex: 1, minWidth: 0, gap: 3 },
  sheet: {
    maxHeight: "82%",
    maxWidth: 720,
    width: "100%",
    alignSelf: "center"
  },
  trigger: {
    alignItems: "center",
    borderWidth: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    minHeight: 52,
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 16
  }
});
