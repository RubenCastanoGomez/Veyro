import { useLocalSearchParams } from "expo-router";

import { ClientTransferDetailScreen } from "@mobile/features/client";

export default function ClientTransferDetailRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ClientTransferDetailScreen transferId={id ?? ""} />;
}
