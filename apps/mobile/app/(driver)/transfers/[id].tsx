import { useLocalSearchParams } from "expo-router";
import { DriverTransferDetailScreen } from "@mobile/features/driver";
export default function DriverTransferRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <DriverTransferDetailScreen transferId={id ?? ""} />;
}
