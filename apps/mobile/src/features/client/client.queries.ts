import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient
} from "@tanstack/react-query";
import { randomUUID } from "expo-crypto";
import { useRef } from "react";

import type {
  ClientCreateTransferRequest,
  ClientTransferPageResponse
} from "@veyro/api-contracts";

import { useActiveEvent } from "@mobile/features/event-context";
import { useNetwork } from "@mobile/features/network";
import { outbox } from "@mobile/storage";

import {
  cancelClientTransfer,
  createClientTransfer,
  fetchClientHome,
  fetchClientLocations,
  fetchClientTransfer,
  fetchClientTransfers,
  updateClientTransferNotes
} from "./client.service";
import { createClientTransferIdempotencyManager } from "./client-idempotency";

export const clientQueryKeys = {
  root: (eventId: string) =>
    ["mobile", "event-scoped", eventId, "client"] as const,
  home: (eventId: string) =>
    [...clientQueryKeys.root(eventId), "home"] as const,
  locations: (eventId: string) =>
    [...clientQueryKeys.root(eventId), "locations"] as const,
  transfer: (eventId: string, transferId: string) =>
    [...clientQueryKeys.root(eventId), "transfer", transferId] as const,
  transfers: (eventId: string, mode: "active" | "history" | "upcoming") =>
    [...clientQueryKeys.root(eventId), "transfers", mode] as const
};

function useClientEventId() {
  const event = useActiveEvent();
  if (!event.membership || event.membership.role !== "client") {
    throw new Error("active_client_event_required");
  }
  return event.membership.eventId;
}

export function useClientHome() {
  const eventId = useClientEventId();
  return useQuery({
    queryFn: () => fetchClientHome(eventId),
    queryKey: clientQueryKeys.home(eventId),
    refetchInterval: 30_000
  });
}

export function useClientLocations() {
  const eventId = useClientEventId();
  return useQuery({
    queryFn: () => fetchClientLocations(eventId),
    queryKey: clientQueryKeys.locations(eventId),
    staleTime: 5 * 60_000
  });
}

export function useClientTransfers(mode: "active" | "history" | "upcoming") {
  const eventId = useClientEventId();
  return useInfiniteQuery<ClientTransferPageResponse, Error>({
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) =>
      fetchClientTransfers(eventId, mode, pageParam as string | null),
    queryKey: clientQueryKeys.transfers(eventId, mode)
  });
}

export function useClientTransfer(transferId: string) {
  const eventId = useClientEventId();
  return useQuery({
    enabled: Boolean(transferId),
    queryFn: () => fetchClientTransfer(eventId, transferId),
    queryKey: clientQueryKeys.transfer(eventId, transferId),
    refetchInterval: 30_000
  });
}

function useClientInvalidation() {
  const eventId = useClientEventId();
  const queryClient = useQueryClient();
  return {
    eventId,
    invalidate: () =>
      queryClient.invalidateQueries({ queryKey: clientQueryKeys.root(eventId) })
  };
}

export function useCreateClientTransfer() {
  const { invalidate } = useClientInvalidation();
  const manager = useRef(
    createClientTransferIdempotencyManager(() => randomUUID())
  ).current;
  return useMutation({
    mutationFn: (request: ClientCreateTransferRequest) => {
      const key = manager.keyFor(request);
      return createClientTransfer(request, key).then((response) => ({
        ...response,
        idempotencyKey: key
      }));
    },
    onSuccess: (response) => {
      manager.complete(response.idempotencyKey);
      return invalidate();
    }
  });
}

export function useUpdateClientTransferNotes() {
  const { eventId, invalidate } = useClientInvalidation();
  const network = useNetwork();
  return useMutation<
    { queued: boolean; updatedAt: string },
    Error,
    { expectedUpdatedAt: string; notes: string | null; transferId: string }
  >({
    mutationFn: (input: {
      expectedUpdatedAt: string;
      notes: string | null;
      transferId: string;
    }) => {
      if (network.status !== "online") {
        return outbox
          .enqueue({
            entityId: input.transferId,
            entityType: "transfer",
            eventId,
            expectedVersion: input.expectedUpdatedAt,
            kind: "client_note_update",
            payload: { notes: input.notes }
          })
          .then(() => ({
            queued: true as const,
            updatedAt: input.expectedUpdatedAt
          }));
      }
      return updateClientTransferNotes({
        ...input,
        eventId,
        idempotencyKey: randomUUID()
      }).then((result) => ({
        ...result,
        queued: false as const
      }));
    },
    onSuccess: invalidate
  });
}

export function useCancelClientTransfer() {
  const { eventId, invalidate } = useClientInvalidation();
  return useMutation({
    mutationFn: (input: { expectedUpdatedAt: string; transferId: string }) =>
      cancelClientTransfer({ ...input, eventId }),
    onSuccess: invalidate
  });
}
