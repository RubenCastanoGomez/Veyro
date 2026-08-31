import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { useTabOptions } from "@mobile/components/tab-options";
import { TabScreenArea } from "@mobile/components/screen";
import { RoleGuard } from "@mobile/features/navigation";
import { DriverRealtimeProvider } from "@mobile/features/driver";
import { DriverTrackingProvider } from "@mobile/features/location";
import { useMobileI18n } from "@mobile/features/i18n";

export default function DriverLayout() {
  const { text } = useMobileI18n();
  const tabOptions = useTabOptions();
  return (
    <RoleGuard role="driver">
      <DriverTrackingProvider>
        <DriverRealtimeProvider>
          <TabScreenArea>
            <Tabs screenOptions={tabOptions}>
              <Tabs.Screen
                name="home"
                options={{
                  tabBarIcon: ({ color, size }) => (
                    <Ionicons color={color} name="home-outline" size={size} />
                  ),
                  title: text("driver.homeTab")
                }}
              />
              <Tabs.Screen
                name="transfers/index"
                options={{
                  tabBarIcon: ({ color, size }) => (
                    <Ionicons color={color} name="car-outline" size={size} />
                  ),
                  title: text("driver.transfersTab")
                }}
              />
              <Tabs.Screen
                name="incidents/index"
                options={{
                  tabBarIcon: ({ color, size }) => (
                    <Ionicons
                      color={color}
                      name="alert-circle-outline"
                      size={size}
                    />
                  ),
                  title: text("driver.incidentsTab")
                }}
              />
              <Tabs.Screen
                name="profile"
                options={{
                  tabBarIcon: ({ color, size }) => (
                    <Ionicons color={color} name="person-outline" size={size} />
                  ),
                  title: text("driver.profileTab")
                }}
              />
              <Tabs.Screen name="transfers/[id]" options={{ href: null }} />
              <Tabs.Screen name="transfers/[id]/map" options={{ href: null }} />
              <Tabs.Screen name="incidents/new" options={{ href: null }} />
              <Tabs.Screen name="incidents/[id]" options={{ href: null }} />
            </Tabs>
          </TabScreenArea>
        </DriverRealtimeProvider>
      </DriverTrackingProvider>
    </RoleGuard>
  );
}
