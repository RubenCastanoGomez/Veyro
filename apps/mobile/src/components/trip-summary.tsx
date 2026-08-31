import { Ionicons } from "@expo/vector-icons";
import { StyleSheet, View } from "react-native";

import { useMobileTheme } from "@mobile/theme";

import { AppText } from "./app-text";

export function TripSummary({
  origin,
  destination,
  time
}: {
  origin: string;
  destination: string;
  time?: string;
}) {
  const theme = useMobileTheme();
  return (
    <View style={styles.trip}>
      {time ? <AppText variant="cardTitle">{time}</AppText> : null}
      <View style={styles.row}>
        <Ionicons
          name="radio-button-on-outline"
          size={18}
          color={theme.colors.primary}
          accessible={false}
        />
        <AppText variant="bodyStrong" style={styles.label}>
          {origin}
        </AppText>
      </View>
      <View style={styles.row}>
        <Ionicons
          name="location-outline"
          size={18}
          color={theme.colors.textMuted}
          accessible={false}
        />
        <AppText style={styles.label}>{destination}</AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  trip: { gap: 12 },
  row: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  label: { flex: 1, minWidth: 0 }
});
