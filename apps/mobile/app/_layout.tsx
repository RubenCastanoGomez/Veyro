import "@mobile/features/location/background-task";

import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { OfflineBanner } from "@mobile/components";
import { AuthProvider } from "@mobile/features/auth";
import { EventProvider } from "@mobile/features/event-context";
import { MobileI18nProvider } from "@mobile/features/i18n";
import { NetworkProvider } from "@mobile/features/network";
import { NotificationObserver } from "@mobile/features/notifications";
import { OfflineSyncProvider } from "@mobile/features/offline";
import { UpgradeProvider } from "@mobile/features/upgrade";
import { MobileQueryProvider } from "@mobile/services/query-client";
import { MobileThemeProvider, useMobileTheme } from "@mobile/theme";

export const unstable_settings = {
  initialRouteName: "bootstrap"
};

function RootNavigator() {
  const theme = useMobileTheme();

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <StatusBar style={theme.mode === "dark" ? "light" : "dark"} />
      <Stack
        screenOptions={{
          contentStyle: { backgroundColor: theme.colors.background },
          headerShown: false
        }}
      />
      <OfflineBanner />
    </View>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <MobileThemeProvider>
        <MobileI18nProvider>
          <NetworkProvider>
            <MobileQueryProvider>
              <AuthProvider>
                <EventProvider>
                  <UpgradeProvider>
                    <OfflineSyncProvider>
                      <NotificationObserver>
                        <RootNavigator />
                      </NotificationObserver>
                    </OfflineSyncProvider>
                  </UpgradeProvider>
                </EventProvider>
              </AuthProvider>
            </MobileQueryProvider>
          </NetworkProvider>
        </MobileI18nProvider>
      </MobileThemeProvider>
    </SafeAreaProvider>
  );
}
