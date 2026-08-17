import { useLocalSearchParams } from "expo-router";
import { DriverIncidentNewScreen } from "@mobile/features/driver";
export default function DriverIncidentNewRoute() {
  const { transferId } = useLocalSearchParams<{ transferId?: string }>();
  return <DriverIncidentNewScreen transferId={transferId} />;
}
