import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient
} from "@tanstack/react-query";
import { randomUUID } from "expo-crypto";

import type { DriverTransferPageResponse } from "@veyro/api-contracts";
import type { TransferStatus } from "@veyro/domain";

import { useActiveEvent } from "@mobile/features/event-context";
import { getSupabaseClient } from "@mobile/services/supabase";

import {
  createDriverIncident,
  endDriverShift,
  fetchDriverHome,
  fetchDriverIncidents,
  fetchDriverTransfer,
  fetchDriverTransfers,
  startDriverShift,
  transitionDriverTransfer
} from "./driver.service";

export const driverQueryKeys = {
  root: (eventId: string) =>
    ["mobile", "event-scoped", eventId, "driver"] as const,
  home: (eventId: string) =>
    [...driverQueryKeys.root(eventId), "home"] as const,
  incidents: (eventId: string) =>
    [...driverQueryKeys.root(eventId), "incidents"] as const,
  transfer: (eventId: string, transferId: string) =>
    [...driverQueryKeys.root(eventId), "transfer", transferId] as const,
  transfers: (eventId: string, mode: "active" | "history") =>
    [...driverQueryKeys.root(eventId), "transfers", mode] as const
};

function useDriverEventId() {
  const event = useActiveEvent();
  if (!event.membership || event.membership.role !== "driver") {
    throw new Error("active_driver_event_required");
  }
  return event.membership.eventId;
}

export function useDriverHome() {
  const eventId = useDriverEventId();
  return useQuery({
    queryFn: () => fetchDriverHome(getSupabaseClient(), eventId),
    queryKey: driverQueryKeys.home(eventId),
    refetchInterval: 30_000
  });
}

export function useDriverTransfers(mode: "active" | "history") {
  const eventId = useDriverEventId();
  return useInfiniteQuery<DriverTransferPageResponse, Error>({
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) =>
      fetchDriverTransfers(
        getSupabaseClient(),
        eventId,
        mode,
        pageParam as string | null
      ),
    queryKey: driverQueryKeys.transfers(eventId, mode)
  });
}

export function useDriverTransfer(transferId: string) {
  const eventId = useDriverEventId();
  return useQuery({
    enabled: Boolean(transferId),
    queryFn: () =>
      fetchDriverTransfer(getSupabaseClient(), eventId, transferId),
    queryKey: driverQueryKeys.transfer(eventId, transferId)
  });
}

export function useDriverIncidents() {
  const eventId = useDriverEventId();
  return useQuery({
    queryFn: () => fetchDriverIncidents(getSupabaseClient(), eventId),
    queryKey: driverQueryKeys.incidents(eventId)
  });
}

function useInvalidateDriver() {
  const eventId = useDriverEventId();
  const queryClient = useQueryClient();
  return {
    eventId,
    invalidate: () =>
      queryClient.invalidateQueries({ queryKey: driverQueryKeys.root(eventId) })
  };
}

export function useStartDriverShift() {
  const { eventId, invalidate } = useInvalidateDriver();
  return useMutation({
    mutationFn: () => startDriverShift(getSupabaseClient(), eventId),
    onSuccess: invalidate
  });
}

export function useEndDriverShift() {
  const { eventId, invalidate } = useInvalidateDriver();
  return useMutation({
    mutationFn: () => endDriverShift(getSupabaseClient(), eventId),
    onSuccess: invalidate
  });
}

export function useTransitionDriverTransfer() {
  const { eventId, invalidate } = useInvalidateDriver();
  return useMutation({
    mutationFn: (input: {
      expectedStatus: TransferStatus;
      nextStatus: TransferStatus;
      transferId: string;
    }) =>
      transitionDriverTransfer(getSupabaseClient(), {
        ...input,
        eventId,
        idempotencyKey: randomUUID()
      }),
    onSuccess: invalidate
  });
}

export function useCreateDriverIncident() {
  const { eventId, invalidate } = useInvalidateDriver();
  return useMutation({
    mutationFn: (input: {
      description: string;
      transferId?: string | null;
      type: string;
    }) =>
      createDriverIncident(getSupabaseClient(), {
        ...input,
        clientMutationId: randomUUID(),
        eventId
      }),
    onSuccess: invalidate
  });
}
