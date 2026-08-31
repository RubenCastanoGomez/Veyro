import { createContext, useContext, type PropsWithChildren } from "react";
import {
  ScrollView,
  KeyboardAvoidingView,
  Platform,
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

const HasTabBar = createContext(false);
export function TabScreenArea({ children }: PropsWithChildren) {
  return <HasTabBar.Provider value>{children}</HasTabBar.Provider>;
}

export function Screen({
  children,
  contentStyle,
  scroll = true,
  testID
}: ScreenProps) {
  const theme = useMobileTheme();
  const hasTabBar = useContext(HasTabBar);
  const content = (
    <View
      style={[
        styles.content,
        {
          padding: theme.spacing.comfortable,
          gap: theme.spacing.comfortable,
          maxWidth: theme.controls.contentWidth
        },
        contentStyle
      ]}
    >
      {children}
    </View>
  );

  return (
    <SafeAreaView
      edges={
        hasTabBar
          ? ["top", "right", "left"]
          : ["top", "right", "bottom", "left"]
      }
      style={[styles.safeArea, { backgroundColor: theme.colors.background }]}
      testID={testID}
    >
      <KeyboardAvoidingView
        style={styles.safeArea}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {scroll ? (
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
          >
            {content}
          </ScrollView>
        ) : (
          content
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  content: {
    alignSelf: "center",
    flex: 1,
    width: "100%"
  },
  safeArea: {
    flex: 1
  },
  scrollContent: {
    flexGrow: 1
  }
});
