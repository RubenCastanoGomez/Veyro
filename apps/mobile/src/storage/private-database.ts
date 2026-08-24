import { randomUUID } from "expo-crypto";
import * as SQLite from "expo-sqlite";

import { secureStorage } from "./secure-storage";

const DATABASE_NAME = "veyro-private.db";
const DATABASE_KEY = "veyro-private-database-key-v1";
const DATABASE_VERSION = 1;

let databasePromise: Promise<SQLite.SQLiteDatabase> | null = null;

async function getDatabaseKey() {
  const existing = await secureStorage.getItem(DATABASE_KEY);
  if (existing && /^[a-f0-9]{64}$/i.test(existing)) return existing;
  const created = `${randomUUID()}${randomUUID()}`.replaceAll("-", "");
  await secureStorage.setItem(DATABASE_KEY, created);
  return created;
}

async function migrate(database: SQLite.SQLiteDatabase) {
  const version = await database.getFirstAsync<{ user_version: number }>(
    "PRAGMA user_version"
  );
  if ((version?.user_version ?? 0) >= DATABASE_VERSION) return;
  await database.execAsync(`
    CREATE TABLE IF NOT EXISTS cache_entries (
      event_id TEXT NOT NULL,
      namespace TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      payload TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      expires_at TEXT,
      PRIMARY KEY (event_id, namespace, entity_id)
    );
    CREATE INDEX IF NOT EXISTS cache_entries_expiry_idx
      ON cache_entries(expires_at);
    CREATE TABLE IF NOT EXISTS outbox_items (
      id TEXT PRIMARY KEY NOT NULL,
      kind TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      event_id TEXT NOT NULL,
      payload TEXT NOT NULL,
      idempotency_key TEXT NOT NULL,
      expected_version TEXT,
      status TEXT NOT NULL CHECK (status IN ('pending','sending','acknowledged','conflict','failed')),
      attempts INTEGER NOT NULL DEFAULT 0,
      retry_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE UNIQUE INDEX IF NOT EXISTS outbox_idempotency_idx
      ON outbox_items(idempotency_key);
    CREATE INDEX IF NOT EXISTS outbox_pending_idx
      ON outbox_items(status, retry_at, created_at);
    CREATE TABLE IF NOT EXISTS sync_metadata (
      event_id TEXT NOT NULL,
      namespace TEXT NOT NULL,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (event_id, namespace)
    );
    PRAGMA user_version = 1;
  `);
}

export async function getPrivateDatabase() {
  if (!databasePromise) {
    databasePromise = (async () => {
      const database = await SQLite.openDatabaseAsync(DATABASE_NAME);
      const key = await getDatabaseKey();
      await database.execAsync(`PRAGMA key = "x'${key}'";`);
      await database.execAsync("PRAGMA cipher_memory_security = ON;");
      await database.execAsync("PRAGMA journal_mode = WAL;");
      await migrate(database);
      return database;
    })().catch((error) => {
      databasePromise = null;
      throw error;
    });
  }
  return databasePromise;
}

export async function purgePrivateDatabase() {
  const database = await getPrivateDatabase();
  await database.withExclusiveTransactionAsync(async (transaction) => {
    await transaction.execAsync(
      "DELETE FROM cache_entries; DELETE FROM outbox_items; DELETE FROM sync_metadata;"
    );
  });
}
