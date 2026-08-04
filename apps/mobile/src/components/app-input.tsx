import { useId } from "react";
import { StyleSheet, TextInput, View, type TextInputProps } from "react-native";

import { useMobileTheme } from "@mobile/theme";

import { AppText } from "./app-text";

type AppInputProps = TextInputProps & {
  error?: string | null;
  label: string;
};

export function AppInput({ error, label, style, ...props }: AppInputProps) {
  const theme = useMobileTheme();
  const inputId = useId();

  return (
    <View style={styles.field}>
      <AppText nativeID={`${inputId}-label`}>{label}</AppText>
      <TextInput
        {...props}
        accessibilityLabel={label}
        accessibilityLabelledBy={`${inputId}-label`}
        placeholderTextColor={theme.colors.textMuted}
        style={[
          styles.input,
          {
            backgroundColor: theme.colors.background,
            borderColor: error ? theme.colors.danger : theme.colors.border,
            borderRadius: theme.radius.md,
            color: theme.colors.text
          },
          style
        ]}
      />
      {error ? (
        <AppText
          accessibilityLiveRegion="polite"
          tone="danger"
          variant="caption"
        >
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    gap: 6
  },
  input: {
    borderWidth: 1,
    fontSize: 16,
    minHeight: 48,
    paddingHorizontal: 12,
    paddingVertical: 10
  }
});
