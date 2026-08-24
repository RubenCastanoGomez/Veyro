import { useLocalSearchParams } from "expo-router";

import { CoordinatorDriverDetailScreen } from "@mobile/features/coordinator";

export default function CoordinatorDriverDetailRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <CoordinatorDriverDetailScreen driverId={id ?? ""} />;
}
