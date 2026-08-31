import { StyleSheet, View } from "react-native";

import { useMobileTheme } from "@mobile/theme";

import { AppCard } from "./app-card";
import { AppText } from "./app-text";

export function IdentityCard({
  name,
  detail
}: {
  name: string;
  detail?: string | null;
}) {
  const theme = useMobileTheme();
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toLocaleUpperCase();
  return (
    <AppCard style={styles.card}>
      <View
        accessible={false}
        importantForAccessibility="no-hide-descendants"
        style={[styles.avatar, { backgroundColor: theme.colors.primarySoft }]}
      >
        <AppText variant="cardTitle" style={{ color: theme.colors.primary }}>
          {initials}
        </AppText>
      </View>
      <View style={styles.content}>
        <AppText variant="cardTitle">{name}</AppText>
        {detail ? (
          <AppText tone="muted" variant="secondary">
            {detail}
          </AppText>
        ) : null}
      </View>
    </AppCard>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: "row", alignItems: "center", gap: 16 },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center"
  },
  content: { flex: 1, minWidth: 0, gap: 4 }
});
