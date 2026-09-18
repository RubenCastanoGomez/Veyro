import { StyleSheet, Text, View, type ViewProps } from "react-native";

import { mobileBrand } from "@mobile/config/branding";
import { useMobileTheme } from "@mobile/theme";

type BrandLockupProps = ViewProps & {
  compact?: boolean;
  showTagline?: boolean;
};

export function BrandLockup({
  compact = false,
  showTagline = true,
  style,
  ...props
}: BrandLockupProps) {
  const theme = useMobileTheme();

  return (
    <View
      accessibilityLabel={`${mobileBrand.wordmark}. ${mobileBrand.tagline}`}
      accessibilityRole="header"
      {...props}
      style={[styles.container, style]}
    >
      <Text
        allowFontScaling
        style={[
          styles.wordmark,
          {
            color: theme.colors.text,
            fontSize: compact ? 20 : 28,
            lineHeight: compact ? 26 : 34
          }
        ]}
      >
        {mobileBrand.wordmark}
      </Text>
      {showTagline ? (
        <Text
          allowFontScaling
          style={[styles.tagline, { color: theme.colors.textMuted }]}
        >
          {mobileBrand.tagline}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "flex-start",
    gap: 2
  },
  tagline: {
    fontSize: 11,
    fontWeight: "600",
    letterSpacing: 0,
    lineHeight: 16
  },
  wordmark: {
    fontWeight: "700",
    letterSpacing: 0
  }
});
