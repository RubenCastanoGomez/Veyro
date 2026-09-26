import { Image, StyleSheet, Text, View, type ViewProps } from "react-native";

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
      <Image
        accessibilityIgnoresInvertColors
        accessible={false}
        source={
          theme.mode === "dark"
            ? require("../../assets/brand/veyro-symbol-offwhite.png")
            : require("../../assets/brand/veyro-symbol-navy.png")
        }
        style={compact ? styles.symbolCompact : styles.symbol}
      />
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
  symbol: {
    height: 42,
    marginBottom: 6,
    resizeMode: "contain",
    width: 43
  },
  symbolCompact: {
    height: 30,
    marginBottom: 4,
    resizeMode: "contain",
    width: 31
  },
  wordmark: {
    fontWeight: "700",
    letterSpacing: 0
  }
});
