import { useLocalSearchParams } from "expo-router";
import { CoordinatorTransferDetailScreen } from "@mobile/features/coordinator";
export default function CoordinatorTransferDetailRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <CoordinatorTransferDetailScreen transferId={id ?? ""} />;
}
