import type {
  AuthorizedRouteResponse,
  DriverTransferDto
} from "@veyro/api-contracts";
import { mobileApiFetch } from "@mobile/services/mobile-api";

export async function fetchDriverRoute(
  eventId: string,
  transferId: string,
  signal?: AbortSignal
) {
  const query = new URLSearchParams({ eventId, transferId });
  const result = await mobileApiFetch<{ route: AuthorizedRouteResponse }>(
    "/api/mobile/v1/routing/driver-route?" + query,
    {},
    signal
  );
  return result.route;
}

export function routeDestination(transfer: DriverTransferDto) {
  return ["driver_arrived", "passenger_on_board", "in_progress"].includes(
    transfer.status
  )
    ? transfer.destination
    : transfer.origin;
}
