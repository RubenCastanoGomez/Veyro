import DateTimePicker, {
  DateTimePickerAndroid,
  type DateTimePickerEvent
} from "@react-native-community/datetimepicker";
import { Ionicons } from "@expo/vector-icons";
import { useMemo, useState } from "react";
import { Modal, Platform, Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useMobileI18n } from "@mobile/features/i18n";
import { useMobileTheme } from "@mobile/theme";

import { AppButton } from "./app-button";
import { AppCard } from "./app-card";
import { AppText } from "./app-text";

type PickerMode = "date" | "time";

export function parsePickerValue(value: string, mode: PickerMode) {
  const now = new Date();
  if (mode === "date") {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (match) {
      const result = new Date(
        Number(match[1]),
        Number(match[2]) - 1,
        Number(match[3]),
        12
      );
      if (!Number.isNaN(result.getTime())) return result;
    }
    now.setHours(12, 0, 0, 0);
    return now;
  }
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (match) {
    now.setHours(Number(match[1]), Number(match[2]), 0, 0);
  } else {
    now.setSeconds(0, 0);
  }
  return now;
}

export function formatPickerValue(value: Date, mode: PickerMode) {
  const pad = (part: number) => String(part).padStart(2, "0");
  return mode === "date"
    ? `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`
    : `${pad(value.getHours())}:${pad(value.getMinutes())}`;
}

export function AppDateTimeField({
  label,
  mode,
  onChange,
  timeZone,
  value
}: {
  label: string;
  mode: PickerMode;
  onChange: (value: string) => void;
  timeZone: string;
  value: string;
}) {
  const { locale, text } = useMobileI18n();
  const theme = useMobileTheme();
  const insets = useSafeAreaInsets();
  const parsed = useMemo(() => parsePickerValue(value, mode), [mode, value]);
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(parsed);
  const display = value
    ? mode === "date"
      ? parsed.toLocaleDateString(locale)
      : parsed.toLocaleTimeString(locale, {
          hour: "2-digit",
          minute: "2-digit"
        })
    : text(mode === "date" ? "client.selectDate" : "client.selectTime");

  function select(event: DateTimePickerEvent, selected?: Date) {
    if (Platform.OS === "android") {
      if (event.type === "set" && selected) {
        onChange(formatPickerValue(selected, mode));
      }
      return;
    }
    if (selected) setPending(selected);
  }

  function show() {
    const initial = parsePickerValue(value, mode);
    setPending(initial);
    if (Platform.OS === "android") {
      DateTimePickerAndroid.open({
        is24Hour: true,
        mode,
        onChange: select,
        value: initial
      });
      return;
    }
    setOpen(true);
  }

  return (
    <View style={styles.field}>
      <AppText variant="secondary">{label}</AppText>
      <Pressable
        accessibilityLabel={label}
        accessibilityRole="button"
        onPress={show}
        style={({ pressed }) => [
          styles.trigger,
          {
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.border,
            borderRadius: theme.radius.md,
            opacity: pressed ? 0.72 : 1
          }
        ]}
      >
        <Ionicons
          accessible={false}
          color={theme.colors.primary}
          name={mode === "date" ? "calendar-outline" : "time-outline"}
          size={20}
        />
        <AppText style={styles.value} tone={value ? "default" : "muted"}>
          {display}
        </AppText>
      </Pressable>
      <AppText tone="muted" variant="caption">
        {text("client.eventTimezone", { timezone: timeZone })}
      </AppText>
      {Platform.OS === "ios" ? (
        <Modal
          animationType="slide"
          onRequestClose={() => setOpen(false)}
          transparent
          visible={open}
        >
          <View
            style={[
              styles.backdrop,
              { backgroundColor: theme.colors.backdrop }
            ]}
          >
            <AppCard
              style={[
                styles.sheet,
                { paddingBottom: Math.max(insets.bottom, 20) }
              ]}
            >
              <AppText variant="section">{label}</AppText>
              <DateTimePicker
                display="spinner"
                is24Hour
                mode={mode}
                onChange={select}
                value={pending}
              />
              <View style={styles.actions}>
                <AppButton
                  label={text("common.cancel")}
                  onPress={() => setOpen(false)}
                />
                <AppButton
                  label={text("common.confirm")}
                  onPress={() => {
                    onChange(formatPickerValue(pending, mode));
                    setOpen(false);
                  }}
                  variant="primary"
                />
              </View>
            </AppCard>
          </View>
        </Modal>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: "row", gap: 12 },
  backdrop: { flex: 1, justifyContent: "flex-end", padding: 12 },
  field: { gap: 6 },
  sheet: { alignSelf: "center", maxWidth: 720, width: "100%" },
  trigger: {
    alignItems: "center",
    borderWidth: 1,
    flexDirection: "row",
    gap: 12,
    minHeight: 52,
    paddingHorizontal: 16,
    paddingVertical: 12
  },
  value: { flex: 1, minWidth: 0 }
});
