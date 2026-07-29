export const privateNoStoreHeaders = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff"
} as const;

export function privateJsonResponse(body: unknown, init: ResponseInit = {}) {
  const headers = new Headers(init.headers);

  for (const [key, value] of Object.entries(privateNoStoreHeaders)) {
    headers.set(key, value);
  }

  return Response.json(body, {
    ...init,
    headers
  });
}
