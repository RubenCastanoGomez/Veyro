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
    expect(values.has("session.chunk.0")).toBe(true);
    expect(values.has("session.chunk.1")).toBe(true);
    await expect(secureStorage.getItem("session")).resolves.toBe(session);
  });

  it("returns null for a missing key", async () => {
    await expect(secureStorage.getItem("missing")).resolves.toBeNull();
  });

  it("removes the manifest and every chunk", async () => {
    await secureStorage.setItem("session", "a".repeat(2200));
    await secureStorage.removeItem("session");

    expect(values.size).toBe(0);
  });

  it("cleans a corrupt chunked value", async () => {
    await secureStorage.setItem("session", "a".repeat(2200));
    values.delete("session.chunk.1");

    await expect(secureStorage.getItem("session")).resolves.toBeNull();
    expect(values.has("session")).toBe(false);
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
