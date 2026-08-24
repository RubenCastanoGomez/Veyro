import type { ClientCreateTransferRequest } from "@veyro/api-contracts";

export function fingerprintClientTransferRequest(
  request: ClientCreateTransferRequest
) {
  return JSON.stringify(request, Object.keys(request).sort());
}

export function createClientTransferIdempotencyManager(
  createKey: () => string
) {
  let current: { fingerprint: string; key: string } | null = null;
  return {
    complete(key: string) {
      if (current?.key === key) current = null;
    },
    keyFor(request: ClientCreateTransferRequest) {
      const fingerprint = fingerprintClientTransferRequest(request);
      if (current?.fingerprint === fingerprint) return current.key;
      current = { fingerprint, key: createKey() };
      return current.key;
    }
  };
}
