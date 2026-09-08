import * as SecureStore from "expo-secure-store";

import { secureStorage, SecureStorageError } from "./secure-storage";

const mockedSecureStore = jest.mocked(SecureStore);

describe("secureStorage", () => {
  const values = new Map<string, string>();

  beforeEach(() => {
    values.clear();
    mockedSecureStore.getItemAsync.mockImplementation(
      async (key) => values.get(key) ?? null
    );
    mockedSecureStore.setItemAsync.mockImplementation(async (key, value) => {
      values.set(key, value);
    });
    mockedSecureStore.deleteItemAsync.mockImplementation(async (key) => {
      values.delete(key);
    });
  });

  it("writes and reads encrypted chunks", async () => {
    const session = JSON.stringify({
      access_token: "a".repeat(2200),
      refresh_token: "refresh"
    });

    await secureStorage.setItem("session", session);

    expect(values.get("session")).toContain("veyro-secure-v1:");
    expect([...values.keys()].filter((key) => key !== "session")).toHaveLength(
      2
    );
    await expect(secureStorage.getItem("session")).resolves.toBe(session);
  });

  it("returns null for a missing key", async () => {
    await expect(secureStorage.getItem("missing")).resolves.toBeNull();
  });

  it("reads chunk manifests created before generation-specific writes", async () => {
    values.set("session", 'veyro-secure-v1:{"chunks":2}');
    values.set("session.chunk.0", "legacy-");
    values.set("session.chunk.1", "session");

    await expect(secureStorage.getItem("session")).resolves.toBe(
      "legacy-session"
    );
  });

  it("removes the manifest and every chunk", async () => {
    await secureStorage.setItem("session", "a".repeat(2200));
    await secureStorage.removeItem("session");

    expect(values.size).toBe(0);
  });

  it("cleans a corrupt chunked value", async () => {
    await secureStorage.setItem("session", "a".repeat(2200));
    const chunkToDelete = [...values.keys()].find((key) => key !== "session");
    expect(chunkToDelete).toBeDefined();
    if (chunkToDelete) {
      values.delete(chunkToDelete);
    }

    await expect(secureStorage.getItem("session")).resolves.toBeNull();
    expect(values.has("session")).toBe(false);
  });

  it("preserves the previous session when committing a replacement fails", async () => {
    const previousSession = JSON.stringify({
      access_token: "previous",
      refresh_token: "previous-refresh"
    });
    await secureStorage.setItem("session", previousSession);

    let rejectNextManifest = true;
    mockedSecureStore.setItemAsync.mockImplementation(async (key, value) => {
      if (key === "session" && rejectNextManifest) {
        rejectNextManifest = false;
        throw new Error("native");
      }

      values.set(key, value);
    });

    await expect(
      secureStorage.setItem(
        "session",
        JSON.stringify({
          access_token: "replacement",
          refresh_token: "replacement-refresh"
        })
      )
    ).rejects.toMatchObject({ operation: "write" });
    await expect(secureStorage.getItem("session")).resolves.toBe(
      previousSession
    );
  });

  it("preserves the previous session when a replacement chunk write fails", async () => {
    const previousSession = "previous-".repeat(300);
    await secureStorage.setItem("session", previousSession);

    let failed = false;
    mockedSecureStore.setItemAsync.mockImplementation(async (key, value) => {
      if (!failed && key.includes(".generation.") && key.endsWith(".chunk.1")) {
        failed = true;
        throw new Error("native");
      }
      values.set(key, value);
    });

    await expect(
      secureStorage.setItem("session", "replacement-".repeat(300))
    ).rejects.toMatchObject({ operation: "write" });
    await expect(secureStorage.getItem("session")).resolves.toBe(
      previousSession
    );
  });

  it("rotates generations and removes the superseded chunks", async () => {
    await secureStorage.setItem("session", "previous-".repeat(300));
    const previousChunkKeys = [...values.keys()].filter((key) =>
      key.includes(".generation.")
    );

    const replacement = "replacement-".repeat(300);
    await secureStorage.setItem("session", replacement);

    expect(previousChunkKeys.every((key) => !values.has(key))).toBe(true);
    await expect(secureStorage.getItem("session")).resolves.toBe(replacement);
  });

  it("wraps native read and write errors without leaking values", async () => {
    mockedSecureStore.getItemAsync.mockRejectedValueOnce(new Error("native"));
    await expect(secureStorage.getItem("session")).rejects.toMatchObject({
      operation: "read"
    });

    mockedSecureStore.setItemAsync.mockRejectedValueOnce(new Error("native"));
    await expect(
      secureStorage.setItem("session", "secret")
    ).rejects.toBeInstanceOf(SecureStorageError);
  });

  it("rejects values beyond the documented chunk limit", async () => {
    await expect(
      secureStorage.setItem("session", "a".repeat(1800 * 33))
    ).rejects.toMatchObject({ operation: "write" });
  });
});
