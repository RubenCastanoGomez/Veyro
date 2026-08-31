import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { useTabOptions } from "@mobile/components/tab-options";
import { TabScreenArea } from "@mobile/components/screen";

import { ClientRealtimeProvider } from "@mobile/features/client";
import { useMobileI18n } from "@mobile/features/i18n";
import { RoleGuard } from "@mobile/features/navigation";

export default function ClientLayout() {
  const { text } = useMobileI18n();
  const tabOptions = useTabOptions();
  return (
    <RoleGuard role="client">
      <ClientRealtimeProvider>
        <TabScreenArea>
          <Tabs screenOptions={tabOptions}>
            <Tabs.Screen
              name="home"
              options={{
                tabBarIcon: ({ color, size }) => (
                  <Ionicons color={color} name="home-outline" size={size} />
                ),
                title: text("client.homeTab")
              }}
            />
            <Tabs.Screen
              name="request"
              options={{
                tabBarIcon: ({ color, size }) => (
                  <Ionicons
                    color={color}
                    name="add-circle-outline"
                    size={size}
                  />
                ),
                title: text("client.requestTab")
              }}
            />
            <Tabs.Screen
              name="transfers/index"
              options={{
                tabBarIcon: ({ color, size }) => (
                  <Ionicons color={color} name="car-outline" size={size} />
                ),
                title: text("client.transfersTab")
              }}
            />
            <Tabs.Screen
              name="profile"
              options={{
                tabBarIcon: ({ color, size }) => (
                  <Ionicons color={color} name="person-outline" size={size} />
                ),
                title: text("client.profileTab")
              }}
            />
            <Tabs.Screen name="transfers/[id]" options={{ href: null }} />
          </Tabs>
        </TabScreenArea>
      </ClientRealtimeProvider>
    </RoleGuard>
  );
}
