import type {
  ClientCreateTransferRequest,
  ClientCreateTransferResponse,
  ClientEventLocationDto,
  ClientHomeResponse,
  ClientTransferDto,
  ClientTransferPageResponse,
  MobileMutationResponse
} from "@veyro/api-contracts";

import { mobileApiFetch } from "@mobile/services/mobile-api";
import { cachedRequest } from "@mobile/storage";

function query(path: string, params: Record<string, string | null>) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== null) search.set(key, value);
  });
  return `${path}?${search.toString()}`;
}

export function fetchClientHome(eventId: string) {
  return cachedRequest({
    eventId,
    namespace: "client-home",
    fetcher: () =>
      mobileApiFetch<ClientHomeResponse>(
        query("/api/mobile/v1/client/home", { eventId })
      )
  });
}

export function fetchClientLocations(eventId: string) {
  return cachedRequest({
    eventId,
    namespace: "event-locations",
    ttlMs: 24 * 60 * 60_000,
    fetcher: () =>
      mobileApiFetch<ClientEventLocationDto[]>(
        query("/api/mobile/v1/client/locations", { eventId })
      )
  });
}

export function fetchClientTransfers(
  eventId: string,
  mode: "active" | "history" | "upcoming",
  cursor: string | null
) {
  return cachedRequest({
    eventId,
    namespace: `client-transfers-${mode}`,
    entityId: cursor ?? "first",
    fetcher: () =>
      mobileApiFetch<ClientTransferPageResponse>(
        query("/api/mobile/v1/client/transfers", { cursor, eventId, mode })
      )
  });
}

export function fetchClientTransfer(eventId: string, transferId: string) {
  return cachedRequest({
    eventId,
    namespace: "client-transfer",
    entityId: transferId,
    fetcher: () =>
      mobileApiFetch<ClientTransferDto>(
        query(`/api/mobile/v1/client/transfers/${transferId}`, { eventId })
      )
  });
}

export function createClientTransfer(
  request: ClientCreateTransferRequest,
  idempotencyKey: string
) {
  return mobileApiFetch<ClientCreateTransferResponse>(
    "/api/mobile/v1/client/transfers",
    {
      body: JSON.stringify(request),
      headers: { "Idempotency-Key": idempotencyKey },
      method: "POST"
    }
  );
}

export function updateClientTransferNotes(input: {
  eventId: string;
  expectedUpdatedAt: string;
  idempotencyKey: string;
  notes: string | null;
  transferId: string;
}) {
  return mobileApiFetch<MobileMutationResponse>(
    `/api/mobile/v1/client/transfers/${input.transferId}/notes`,
    {
      body: JSON.stringify({
        eventId: input.eventId,
        expectedUpdatedAt: input.expectedUpdatedAt,
        notes: input.notes
      }),
      headers: { "Idempotency-Key": input.idempotencyKey },
      method: "PATCH"
    }
  );
}

export function cancelClientTransfer(input: {
  eventId: string;
  expectedUpdatedAt: string;
  transferId: string;
}) {
  return mobileApiFetch<MobileMutationResponse>(
    `/api/mobile/v1/client/transfers/${input.transferId}/cancel`,
    {
      body: JSON.stringify({
        eventId: input.eventId,
        expectedUpdatedAt: input.expectedUpdatedAt
      }),
      method: "POST"
    }
  );
}
