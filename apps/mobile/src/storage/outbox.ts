import { randomUUID } from "expo-crypto";
import { getPrivateDatabase } from "./private-database";

export type OutboxStatus =
  "acknowledged" | "conflict" | "failed" | "pending" | "sending";
export type OutboxItem = {
  attempts: number;
  createdAt: string;
  entityId: string;
  entityType: string;
  eventId: string;
  expectedVersion: string | null;
  id: string;
  idempotencyKey: string;
  kind: "client_note_update";
  payload: Record<string, unknown>;
  retryAt: string | null;
  status: OutboxStatus;
};

type OutboxRow = {
  attempts: number;
  created_at: string;
  entity_id: string;
  entity_type: string;
  event_id: string;
  expected_version: string | null;
  id: string;
  idempotency_key: string;
  kind: OutboxItem["kind"];
  payload: string;
  retry_at: string | null;
  status: OutboxStatus;
};

function mapRow(row: OutboxRow): OutboxItem {
  return {
    attempts: row.attempts,
    createdAt: row.created_at,
    entityId: row.entity_id,
    entityType: row.entity_type,
    eventId: row.event_id,
    expectedVersion: row.expected_version,
    id: row.id,
    idempotencyKey: row.idempotency_key,
    kind: row.kind,
    payload: JSON.parse(row.payload) as Record<string, unknown>,
    retryAt: row.retry_at,
    status: row.status
  };
}

export const outbox = {
  async enqueue(
    input: Omit<
      OutboxItem,
      "attempts" | "createdAt" | "id" | "idempotencyKey" | "retryAt" | "status"
    >
  ) {
    const database = await getPrivateDatabase();
    const now = new Date().toISOString();
    const item = {
      ...input,
      attempts: 0,
      createdAt: now,
      id: randomUUID(),
      idempotencyKey: randomUUID(),
      retryAt: null,
      status: "pending" as const
    };
    await database.runAsync(
      "INSERT INTO outbox_items (id,kind,entity_type,entity_id,event_id,payload,idempotency_key,expected_version,status,attempts,retry_at,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)",
      item.id,
      item.kind,
      item.entityType,
      item.entityId,
      item.eventId,
      JSON.stringify(item.payload),
      item.idempotencyKey,
      item.expectedVersion,
      item.status,
      item.attempts,
      item.retryAt,
      now,
      now
    );
    return item;
  },
  async pending(eventId: string) {
    const database = await getPrivateDatabase();
    const now = new Date();
    const interruptedBefore = new Date(
      now.getTime() - 5 * 60_000
    ).toISOString();
    const rows = await database.getAllAsync<OutboxRow>(
      "SELECT * FROM outbox_items WHERE event_id = ? AND ((status IN ('pending','failed') AND (retry_at IS NULL OR retry_at <= ?)) OR (status = 'sending' AND updated_at <= ?)) ORDER BY created_at LIMIT 50",
      eventId,
      now.toISOString(),
      interruptedBefore
    );
    return rows.map(mapRow);
  },
  async conflicts(eventId: string) {
    const database = await getPrivateDatabase();
    const rows = await database.getAllAsync<OutboxRow>(
      "SELECT * FROM outbox_items WHERE event_id = ? AND status = 'conflict' ORDER BY created_at",
      eventId
    );
    return rows.map(mapRow);
  },
  async nextRetryAt(eventId: string) {
    const database = await getPrivateDatabase();
    const row = await database.getFirstAsync<{ retry_at: string | null }>(
      "SELECT MIN(retry_at) AS retry_at FROM outbox_items WHERE event_id = ? AND status = 'failed' AND retry_at IS NOT NULL",
      eventId
    );
    return row?.retry_at ?? null;
  },
  async setStatus(
    id: string,
    status: OutboxStatus,
    options: { retryAt?: string | null } = {}
  ) {
    const database = await getPrivateDatabase();
    await database.runAsync(
      "UPDATE outbox_items SET status = ?, attempts = attempts + CASE WHEN ? = 'sending' THEN 1 ELSE 0 END, retry_at = ?, updated_at = ? WHERE id = ?",
      status,
      status,
      options.retryAt ?? null,
      new Date().toISOString(),
      id
    );
  },
  async discard(id: string) {
    const database = await getPrivateDatabase();
    await database.runAsync("DELETE FROM outbox_items WHERE id = ?", id);
  }
};
