import { getPrivateDatabase } from "./private-database";

type CacheRow = { expires_at: string | null; payload: string };

let activeUserId: string | null = null;
let userGeneration = 0;

export function setPrivateCacheUser(userId: string | null) {
  if (activeUserId !== userId) userGeneration += 1;
  activeUserId = userId;
}

function scopedEntityId(entityId: string) {
  if (!activeUserId) return null;
  return `${activeUserId}:${entityId}`;
}

export const privateCache = {
  async get<T>(eventId: string, namespace: string, entityId = "default") {
    const generation = userGeneration;
    const scopedId = scopedEntityId(entityId);
    if (!scopedId) return null;
    const database = await getPrivateDatabase();
    const row = await database.getFirstAsync<CacheRow>(
      "SELECT payload, expires_at FROM cache_entries WHERE event_id = ? AND namespace = ? AND entity_id = ?",
      eventId,
      namespace,
      scopedId
    );
    if (!row || generation !== userGeneration) return null;
    if (row.expires_at && new Date(row.expires_at).getTime() <= Date.now()) {
      await database.runAsync(
        "DELETE FROM cache_entries WHERE event_id = ? AND namespace = ? AND entity_id = ?",
        eventId,
        namespace,
        scopedId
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
    const generation = userGeneration;
    const scopedId = scopedEntityId(options.entityId ?? "default");
    if (!scopedId) {
      throw new Error("private_cache_user_required");
    }
    const database = await getPrivateDatabase();
    if (generation !== userGeneration) return;
    const now = new Date();
    await database.runAsync(
      `INSERT INTO cache_entries (event_id, namespace, entity_id, payload, updated_at, expires_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(event_id, namespace, entity_id) DO UPDATE SET
       payload = excluded.payload, updated_at = excluded.updated_at, expires_at = excluded.expires_at`,
      eventId,
      namespace,
      scopedId,
      JSON.stringify(value),
      now.toISOString(),
      options.ttlMs
        ? new Date(now.getTime() + options.ttlMs).toISOString()
        : null
    );
  },
  async remove(eventId: string, namespace: string, entityId = "default") {
    const scopedId = scopedEntityId(entityId);
    if (!scopedId) return;
    const database = await getPrivateDatabase();
    await database.runAsync(
      "DELETE FROM cache_entries WHERE event_id = ? AND namespace = ? AND entity_id = ?",
      eventId,
      namespace,
      scopedId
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
  const generation = userGeneration;
  try {
    const value = await fetcher();
    if (generation !== userGeneration) {
      throw new Error("private_cache_user_changed");
    }
    // Cache persistence must never delay a successful network response. SQLite
    // can briefly be busy while another event-scoped query is being stored.
    void privateCache
      .set(eventId, namespace, value, { entityId, ttlMs })
      .catch(() => {});
    return value;
  } catch (error) {
    if (generation !== userGeneration) throw error;
    const cached = await privateCache
      .get<T>(eventId, namespace, entityId)
      .catch(() => null);
    if (generation === userGeneration && cached !== null) return cached;
    throw error;
  }
}
