import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { useTabOptions } from "@mobile/components/tab-options";
import { TabScreenArea } from "@mobile/components/screen";

import { CoordinatorRealtimeProvider } from "@mobile/features/coordinator";
import { useMobileI18n } from "@mobile/features/i18n";
import { RoleGuard } from "@mobile/features/navigation";

export default function CoordinatorLayout() {
  const { text } = useMobileI18n();
  const tabOptions = useTabOptions();
  return (
    <RoleGuard role="coordinator">
      <CoordinatorRealtimeProvider>
        <TabScreenArea>
          <Tabs screenOptions={tabOptions}>
            <Tabs.Screen
              name="overview"
              options={{
                tabBarIcon: ({ color, size }) => (
                  <Ionicons color={color} name="grid-outline" size={size} />
                ),
                title: text("coordinator.overviewTab")
              }}
            />
            <Tabs.Screen
              name="live-map"
              options={{
                tabBarIcon: ({ color, size }) => (
                  <Ionicons color={color} name="map-outline" size={size} />
                ),
                title: text("coordinator.liveMapTab")
              }}
            />
            <Tabs.Screen
              name="transfers/index"
              options={{
                tabBarIcon: ({ color, size }) => (
                  <Ionicons color={color} name="car-outline" size={size} />
                ),
                title: text("coordinator.transfersTab")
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
                title: text("coordinator.incidentsTab")
              }}
            />
            <Tabs.Screen
              name="more/index"
              options={{
                tabBarIcon: ({ color, size }) => (
                  <Ionicons
                    color={color}
                    name="ellipsis-horizontal"
                    size={size}
                  />
                ),
                title: text("coordinator.moreTab")
              }}
            />
            <Tabs.Screen name="transfers/[id]" options={{ href: null }} />
            <Tabs.Screen name="incidents/[id]" options={{ href: null }} />
            <Tabs.Screen name="more/drivers" options={{ href: null }} />
            <Tabs.Screen name="more/drivers/[id]" options={{ href: null }} />
          </Tabs>
        </TabScreenArea>
      </CoordinatorRealtimeProvider>
    </RoleGuard>
  );
}
