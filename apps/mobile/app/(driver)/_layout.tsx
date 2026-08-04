import { Stack } from "expo-router";

import { RoleGuard } from "@mobile/features/navigation";

export default function DriverLayout() {
  return (
    <RoleGuard role="driver">
      <Stack screenOptions={{ headerShown: false }} />
    </RoleGuard>
  );
}
