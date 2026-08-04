import { Stack } from "expo-router";

import { RoleGuard } from "@mobile/features/navigation";

export default function CoordinatorLayout() {
  return (
    <RoleGuard role="coordinator">
      <Stack screenOptions={{ headerShown: false }} />
    </RoleGuard>
  );
}
