import { useLocalSearchParams } from "expo-router";
import { DriverIncidentDetailScreen } from "@mobile/features/driver";
export default function DriverIncidentRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <DriverIncidentDetailScreen incidentId={id ?? ""} />;
}
