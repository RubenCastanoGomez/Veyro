export function getOutboxRetryDelay(retryAt: string | null, now = Date.now()) {
  if (!retryAt) return null;
  const timestamp = Date.parse(retryAt);
  if (!Number.isFinite(timestamp)) return null;
  return Math.max(0, timestamp - now);
}
