import type { PropsWithChildren } from "react";
import {
  ScrollView,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useMobileTheme } from "@mobile/theme";

type ScreenProps = PropsWithChildren<{
  contentStyle?: StyleProp<ViewStyle>;
  scroll?: boolean;
  testID?: string;
}>;

export function Screen({
  children,
  contentStyle,
  scroll = true,
  testID
}: ScreenProps) {
  const theme = useMobileTheme();
  const content = (
    <View style={[styles.content, { padding: theme.spacing.md }, contentStyle]}>
      {children}
    </View>
  );

  return (
    <SafeAreaView
      edges={["top", "right", "bottom", "left"]}
      style={[styles.safeArea, { backgroundColor: theme.colors.background }]}
      testID={testID}
    >
      {scroll ? (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {content}
        </ScrollView>
      ) : (
        content
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  content: {
    alignSelf: "center",
    flex: 1,
    gap: 16,
    maxWidth: 720,
    width: "100%"
  },
  safeArea: {
    flex: 1
  },
  scrollContent: {
    flexGrow: 1
  }
});
