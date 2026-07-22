import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { MobileThemeProvider, useMobileTheme } from "@mobile/theme";

export const unstable_settings = {
  initialRouteName: "bootstrap"
};

function RootNavigator() {
  const theme = useMobileTheme();

  return (
    <>
      <StatusBar style={theme.mode === "dark" ? "light" : "dark"} />
      <Stack
        screenOptions={{
          contentStyle: { backgroundColor: theme.colors.background },
          headerShown: false
        }}
      />
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <MobileThemeProvider>
        <RootNavigator />
      </MobileThemeProvider>
    </SafeAreaProvider>
  );
}
