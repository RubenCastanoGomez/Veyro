import { useLocalSearchParams } from "expo-router";
import { CoordinatorIncidentDetailScreen } from "@mobile/features/coordinator";
export default function CoordinatorIncidentDetailRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <CoordinatorIncidentDetailScreen incidentId={id ?? ""} />;
}
