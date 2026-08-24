import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";

import { ClientRealtimeProvider } from "@mobile/features/client";
import { useMobileI18n } from "@mobile/features/i18n";
import { RoleGuard } from "@mobile/features/navigation";

export default function ClientLayout() {
  const { text } = useMobileI18n();
  return (
    <RoleGuard role="client">
      <ClientRealtimeProvider>
        <Tabs screenOptions={{ headerShown: false }}>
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
                <Ionicons color={color} name="add-circle-outline" size={size} />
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
      </ClientRealtimeProvider>
    </RoleGuard>
  );
}
