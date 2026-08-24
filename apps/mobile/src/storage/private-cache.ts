import { getPrivateDatabase } from "./private-database";

type CacheRow = { expires_at: string | null; payload: string };

export const privateCache = {
  async get<T>(eventId: string, namespace: string, entityId = "default") {
    const database = await getPrivateDatabase();
    const row = await database.getFirstAsync<CacheRow>(
      "SELECT payload, expires_at FROM cache_entries WHERE event_id = ? AND namespace = ? AND entity_id = ?",
      eventId,
      namespace,
      entityId
    );
    if (!row) return null;
    if (row.expires_at && new Date(row.expires_at).getTime() <= Date.now()) {
      await database.runAsync(
        "DELETE FROM cache_entries WHERE event_id = ? AND namespace = ? AND entity_id = ?",
        eventId,
        namespace,
        entityId
      );
      return null;
    }
    try {
      return JSON.parse(row.payload) as T;
    } catch {
      return null;
    }
  },
  async set(
    eventId: string,
    namespace: string,
    value: unknown,
    options: { entityId?: string; ttlMs?: number } = {}
  ) {
    const database = await getPrivateDatabase();
    const now = new Date();
    await database.runAsync(
      `INSERT INTO cache_entries (event_id, namespace, entity_id, payload, updated_at, expires_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(event_id, namespace, entity_id) DO UPDATE SET
       payload = excluded.payload, updated_at = excluded.updated_at, expires_at = excluded.expires_at`,
      eventId,
      namespace,
      options.entityId ?? "default",
      JSON.stringify(value),
      now.toISOString(),
      options.ttlMs
        ? new Date(now.getTime() + options.ttlMs).toISOString()
        : null
    );
  },
  async remove(eventId: string, namespace: string, entityId = "default") {
    const database = await getPrivateDatabase();
    await database.runAsync(
      "DELETE FROM cache_entries WHERE event_id = ? AND namespace = ? AND entity_id = ?",
      eventId,
      namespace,
      entityId
    );
  }
};

export async function cachedRequest<T>({
  eventId,
  fetcher,
  namespace,
  entityId = "default",
  ttlMs
}: {
  eventId: string;
  fetcher: () => Promise<T>;
  namespace: string;
  entityId?: string;
  ttlMs?: number;
}) {
  try {
    const value = await fetcher();
    // Cache persistence must never delay a successful network response. SQLite
    // can briefly be busy while another event-scoped query is being stored.
    void privateCache
      .set(eventId, namespace, value, { entityId, ttlMs })
      .catch(() => {});
    return value;
  } catch (error) {
    const cached = await privateCache
      .get<T>(eventId, namespace, entityId)
      .catch(() => null);
    if (cached !== null) return cached;
    throw error;
  }
}
