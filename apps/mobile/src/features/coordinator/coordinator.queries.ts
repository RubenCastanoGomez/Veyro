import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient
} from "@tanstack/react-query";
import type {
  CoordinatorIncidentPageResponse,
  CoordinatorRejectTransferRequest,
  CoordinatorTransferPageResponse
} from "@veyro/api-contracts";
import { useActiveEvent } from "@mobile/features/event-context";
import {
  fetchCoordinatorDriverRoute,
  fetchCoordinatorIncident,
  fetchCoordinatorDrivers,
  fetchCoordinatorIncidents,
  fetchCoordinatorLiveMap,
  fetchCoordinatorOverview,
  fetchCoordinatorTransfer,
  fetchCoordinatorTransfers,
  rejectCoordinatorTransfer,
  retryCoordinatorAssignment,
  updateCoordinatorIncident,
  updateCoordinatorNotes
} from "./coordinator.service";

export const coordinatorQueryKeys = {
  root: (eventId: string) =>
    ["mobile", "event-scoped", eventId, "coordinator"] as const,
  overview: (eventId: string) =>
    [...coordinatorQueryKeys.root(eventId), "overview"] as const,
  liveMap: (eventId: string) =>
    [...coordinatorQueryKeys.root(eventId), "live-map"] as const,
  drivers: (eventId: string) =>
    [...coordinatorQueryKeys.root(eventId), "drivers"] as const,
  incident: (eventId: string, incidentId: string) =>
    [...coordinatorQueryKeys.root(eventId), "incident", incidentId] as const,
  incidents: (eventId: string, mode: string) =>
    [...coordinatorQueryKeys.root(eventId), "incidents", mode] as const,
  transfer: (eventId: string, transferId: string) =>
    [...coordinatorQueryKeys.root(eventId), "transfer", transferId] as const,
  transfers: (eventId: string, mode: string) =>
    [...coordinatorQueryKeys.root(eventId), "transfers", mode] as const,
  route: (eventId: string, driverId: string) =>
    [...coordinatorQueryKeys.root(eventId), "route", driverId] as const
};

function useCoordinatorEventId() {
  const event = useActiveEvent();
  if (!event.membership || event.membership.role !== "coordinator")
    throw new Error("active_coordinator_event_required");
  return event.membership.eventId;
}
export function useCoordinatorOverview() {
  const eventId = useCoordinatorEventId();
  return useQuery({
    queryFn: () => fetchCoordinatorOverview(eventId),
    queryKey: coordinatorQueryKeys.overview(eventId),
    refetchInterval: 30_000
  });
}
export function useCoordinatorLiveMap() {
  const eventId = useCoordinatorEventId();
  return useQuery({
    queryFn: () => fetchCoordinatorLiveMap(eventId),
    queryKey: coordinatorQueryKeys.liveMap(eventId)
  });
}
export function useCoordinatorDrivers() {
  const eventId = useCoordinatorEventId();
  return useQuery({
    queryFn: () => fetchCoordinatorDrivers(eventId),
    queryKey: coordinatorQueryKeys.drivers(eventId)
  });
}
export function useCoordinatorTransfer(id: string) {
  const eventId = useCoordinatorEventId();
  return useQuery({
    enabled: Boolean(id),
    queryFn: () => fetchCoordinatorTransfer(eventId, id),
    queryKey: coordinatorQueryKeys.transfer(eventId, id)
  });
}
export function useCoordinatorTransfers(
  mode: "active" | "needs_attention" | "pending" | "recent"
) {
  const eventId = useCoordinatorEventId();
  return useInfiniteQuery<CoordinatorTransferPageResponse, Error>({
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) =>
      fetchCoordinatorTransfers(eventId, mode, pageParam as string | null),
    queryKey: coordinatorQueryKeys.transfers(eventId, mode)
  });
}
export function useCoordinatorIncidents(
  mode: "open" | "recent" | "under_review"
) {
  const eventId = useCoordinatorEventId();
  return useInfiniteQuery<CoordinatorIncidentPageResponse, Error>({
    getNextPageParam: (page) => page.nextCursor ?? undefined,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) =>
      fetchCoordinatorIncidents(eventId, mode, pageParam as string | null),
    queryKey: coordinatorQueryKeys.incidents(eventId, mode)
  });
}
export function useCoordinatorIncident(incidentId: string) {
  const eventId = useCoordinatorEventId();
  return useQuery({
    enabled: Boolean(incidentId),
    queryFn: () => fetchCoordinatorIncident(eventId, incidentId),
    queryKey: coordinatorQueryKeys.incident(eventId, incidentId)
  });
}
export function useCoordinatorRoute(driverId: string | null) {
  const eventId = useCoordinatorEventId();
  return useQuery({
    enabled: Boolean(driverId),
    queryFn: ({ signal }) =>
      fetchCoordinatorDriverRoute(eventId, driverId ?? "", signal),
    queryKey: coordinatorQueryKeys.route(eventId, driverId ?? "none"),
    staleTime: 30_000
  });
}

function useInvalidation() {
  const eventId = useCoordinatorEventId();
  const client = useQueryClient();
  return {
    eventId,
    invalidate: () =>
      client.invalidateQueries({ queryKey: coordinatorQueryKeys.root(eventId) })
  };
}
export function useCoordinatorNotesMutation() {
  const { eventId, invalidate } = useInvalidation();
  return useMutation({
    mutationFn: (input: {
      expectedUpdatedAt: string;
      notes: string | null;
      transferId: string;
    }) => updateCoordinatorNotes({ eventId, ...input }),
    onSuccess: invalidate
  });
}
export function useCoordinatorRejectMutation() {
  const { eventId, invalidate } = useInvalidation();
  return useMutation({
    mutationFn: (input: {
      request: CoordinatorRejectTransferRequest;
      transferId: string;
    }) => rejectCoordinatorTransfer({ eventId, ...input }),
    onSuccess: invalidate
  });
}
export function useCoordinatorAssignMutation() {
  const { eventId, invalidate } = useInvalidation();
  return useMutation({
    mutationFn: (transferId: string) =>
      retryCoordinatorAssignment(eventId, transferId),
    onSuccess: invalidate
  });
}
export function useCoordinatorIncidentMutation() {
  const { eventId, invalidate } = useInvalidation();
  return useMutation({
    mutationFn: (input: {
      incidentId: string;
      status: "dismissed" | "resolved" | "under_review";
    }) => updateCoordinatorIncident({ eventId, ...input }),
    onSuccess: invalidate
  });
}
