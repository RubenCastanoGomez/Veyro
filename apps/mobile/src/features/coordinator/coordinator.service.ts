import type {
  AuthorizedRouteResponse,
  CoordinatorDriverDto,
  CoordinatorIncidentPageResponse,
  CoordinatorLiveMapResponse,
  CoordinatorOverviewResponse,
  CoordinatorRejectTransferRequest,
  CoordinatorTransferDto,
  CoordinatorTransferPageResponse,
  MobileMutationResponse
} from "@veyro/api-contracts";

import { mobileApiFetch } from "@mobile/services/mobile-api";
import { cachedRequest } from "@mobile/storage";

function pathWithQuery(path: string, values: Record<string, string | null>) {
  const query = new URLSearchParams();
  Object.entries(values).forEach(
    ([key, value]) => value !== null && query.set(key, value)
  );
  return `${path}?${query.toString()}`;
}

export function fetchCoordinatorOverview(eventId: string) {
  return cachedRequest({
    eventId,
    namespace: "coordinator-overview",
    fetcher: () =>
      mobileApiFetch<CoordinatorOverviewResponse>(
        pathWithQuery("/api/mobile/v1/coordinator/overview", { eventId })
      )
  });
}
export function fetchCoordinatorTransfers(
  eventId: string,
  mode: "active" | "needs_attention" | "pending" | "recent",
  cursor: string | null
) {
  return cachedRequest({
    eventId,
    namespace: `coordinator-transfers-${mode}`,
    entityId: cursor ?? "first",
    fetcher: () =>
      mobileApiFetch<CoordinatorTransferPageResponse>(
        pathWithQuery("/api/mobile/v1/coordinator/transfers", {
          cursor,
          eventId,
          mode
        })
      )
  });
}
export function fetchCoordinatorTransfer(eventId: string, transferId: string) {
  return cachedRequest({
    eventId,
    namespace: "coordinator-transfer",
    entityId: transferId,
    fetcher: () =>
      mobileApiFetch<CoordinatorTransferDto>(
        pathWithQuery(`/api/mobile/v1/coordinator/transfers/${transferId}`, {
          eventId
        })
      )
  });
}
export function fetchCoordinatorLiveMap(eventId: string) {
  return cachedRequest({
    eventId,
    namespace: "coordinator-live-map",
    ttlMs: 5 * 60_000,
    fetcher: () =>
      mobileApiFetch<CoordinatorLiveMapResponse>(
        pathWithQuery("/api/mobile/v1/coordinator/live-map", { eventId })
      )
  });
}
export function fetchCoordinatorDrivers(eventId: string) {
  return mobileApiFetch<CoordinatorDriverDto[]>(
    pathWithQuery("/api/mobile/v1/coordinator/drivers", { eventId })
  );
}
export function fetchCoordinatorIncidents(
  eventId: string,
  mode: "open" | "recent" | "under_review",
  cursor: string | null
) {
  return mobileApiFetch<CoordinatorIncidentPageResponse>(
    pathWithQuery("/api/mobile/v1/coordinator/incidents", {
      cursor,
      eventId,
      mode
    })
  );
}
export function fetchCoordinatorIncident(eventId: string, incidentId: string) {
  return mobileApiFetch<CoordinatorIncidentPageResponse["items"][number]>(
    pathWithQuery(`/api/mobile/v1/coordinator/incidents/${incidentId}`, {
      eventId
    })
  );
}
export async function fetchCoordinatorDriverRoute(
  eventId: string,
  driverId: string,
  signal?: AbortSignal
) {
  const result = await mobileApiFetch<{
    route: AuthorizedRouteResponse & { transferId: string };
  }>(
    pathWithQuery("/api/mobile/v1/routing/coordinator-driver-route", {
      driverId,
      eventId
    }),
    {},
    signal
  );
  return result.route;
}
export function updateCoordinatorNotes(input: {
  eventId: string;
  expectedUpdatedAt: string;
  notes: string | null;
  transferId: string;
}) {
  return mobileApiFetch<MobileMutationResponse>(
    `/api/mobile/v1/coordinator/transfers/${input.transferId}/notes`,
    {
      body: JSON.stringify({
        eventId: input.eventId,
        expectedUpdatedAt: input.expectedUpdatedAt,
        notes: input.notes
      }),
      method: "PATCH"
    }
  );
}
export function rejectCoordinatorTransfer(input: {
  eventId: string;
  request: CoordinatorRejectTransferRequest;
  transferId: string;
}) {
  return mobileApiFetch<MobileMutationResponse>(
    `/api/mobile/v1/coordinator/transfers/${input.transferId}/reject`,
    {
      body: JSON.stringify({ eventId: input.eventId, ...input.request }),
      method: "POST"
    }
  );
}
export function retryCoordinatorAssignment(
  eventId: string,
  transferId: string
) {
  return mobileApiFetch<{ assigned: boolean; updatedAt: string }>(
    `/api/mobile/v1/coordinator/transfers/${transferId}/assign`,
    { body: JSON.stringify({ eventId }), method: "POST" }
  );
}
export function updateCoordinatorIncident(input: {
  eventId: string;
  incidentId: string;
  status: "dismissed" | "resolved" | "under_review";
}) {
  return mobileApiFetch<MobileMutationResponse>(
    `/api/mobile/v1/coordinator/incidents/${input.incidentId}`,
    {
      body: JSON.stringify({ eventId: input.eventId, status: input.status }),
      method: "PATCH"
    }
  );
}
