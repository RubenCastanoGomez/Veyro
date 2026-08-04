import { Stack } from "expo-router";

import { RoleGuard } from "@mobile/features/navigation";

export default function ClientLayout() {
  return (
    <RoleGuard role="client">
      <Stack screenOptions={{ headerShown: false }} />
    </RoleGuard>
  );
}
