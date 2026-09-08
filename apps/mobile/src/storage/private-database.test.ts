const mockOpenDatabaseAsync = jest.fn();
const mockGetSecureItem = jest.fn();
const mockSetSecureItem = jest.fn();

jest.mock("expo-crypto", () => ({
  randomUUID: () => "11111111-1111-1111-1111-111111111111"
}));

jest.mock("expo-sqlite", () => ({
  openDatabaseAsync: (...args: unknown[]) => mockOpenDatabaseAsync(...args)
}));

jest.mock("./secure-storage", () => ({
  secureStorage: {
    getItem: (...args: unknown[]) => mockGetSecureItem(...args),
    setItem: (...args: unknown[]) => mockSetSecureItem(...args)
  }
}));

function createDatabase(options?: { failWith?: Error }) {
  let failed = false;
  const database = {
    closeAsync: jest.fn(async () => undefined),
    execAsync: jest.fn(async () => {
      if (options?.failWith && !failed) {
        failed = true;
        throw options.failWith;
      }
    }),
    getFirstAsync: jest.fn(async () => ({ user_version: 1 })),
    runAsync: jest.fn(async () => undefined),
    withTransactionAsync: jest.fn(async (task: () => Promise<void>) => task())
  };
  return database;
}

function loadPrivateDatabaseModule() {
  return jest.requireActual<typeof import("./private-database")>(
    "./private-database"
  );
}

describe("private database recovery", () => {
  beforeEach(() => {
    jest.resetModules();
    mockOpenDatabaseAsync.mockReset();
    mockGetSecureItem.mockReset();
    mockSetSecureItem.mockReset();
    mockGetSecureItem.mockImplementation(async (key: string) =>
      key === "veyro-private-database-key-v1" ? "a".repeat(64) : null
    );
  });

  it("preserves an unreadable cache and atomically selects a verified replacement", async () => {
    const unreadable = createDatabase({
      failWith: new Error("file is not a database")
    });
    const recovered = createDatabase();
    mockOpenDatabaseAsync
      .mockResolvedValueOnce(unreadable)
      .mockResolvedValueOnce(recovered);

    const { getPrivateDatabase } = loadPrivateDatabaseModule();

    await expect(getPrivateDatabase()).resolves.toBe(recovered);
    expect(mockOpenDatabaseAsync).toHaveBeenNthCalledWith(
      1,
      "veyro-private.db"
    );
    expect(mockOpenDatabaseAsync).toHaveBeenNthCalledWith(
      2,
      "veyro-private-11111111-1111-1111-1111-111111111111.db"
    );
    expect(recovered.execAsync).toHaveBeenNthCalledWith(
      1,
      `PRAGMA key = "x'${"a".repeat(64)}'";`
    );
    expect(unreadable.closeAsync).toHaveBeenCalledTimes(1);
    expect(mockSetSecureItem).toHaveBeenCalledWith(
      "veyro-private-database-name-v1",
      "veyro-private-11111111-1111-1111-1111-111111111111.db"
    );
  });

  it("does not rotate the database for unrelated initialization failures", async () => {
    mockOpenDatabaseAsync.mockResolvedValue(
      createDatabase({ failWith: new Error("migration failed") })
    );

    const { getPrivateDatabase } = loadPrivateDatabaseModule();

    await expect(getPrivateDatabase()).rejects.toThrow("migration failed");
    expect(mockOpenDatabaseAsync).toHaveBeenCalledTimes(1);
    expect(mockSetSecureItem).not.toHaveBeenCalled();
  });

  it("keeps the old generation selected if replacement initialization fails", async () => {
    mockOpenDatabaseAsync
      .mockResolvedValueOnce(
        createDatabase({ failWith: new Error("file is not a database") })
      )
      .mockResolvedValueOnce(
        createDatabase({ failWith: new Error("replacement failed") })
      );

    const { getPrivateDatabase } = loadPrivateDatabaseModule();

    await expect(getPrivateDatabase()).rejects.toThrow(
      "Private database recovery failed."
    );
    expect(mockSetSecureItem).not.toHaveBeenCalled();
  });

  it("purges through the keyed database connection", async () => {
    const database = createDatabase();
    mockOpenDatabaseAsync.mockResolvedValue(database);

    const { purgePrivateDatabase } = loadPrivateDatabaseModule();
    await purgePrivateDatabase();

    expect(database.withTransactionAsync).toHaveBeenCalledTimes(1);
    expect(database.execAsync).toHaveBeenCalledWith(
      "DELETE FROM cache_entries; DELETE FROM outbox_items; DELETE FROM sync_metadata;"
    );
  });

  it("claims legacy cache rows for the authenticated user without purging", async () => {
    const database = createDatabase();
    mockOpenDatabaseAsync.mockResolvedValue(database);

    const { claimLegacyPrivateDatabase } = loadPrivateDatabaseModule();
    await claimLegacyPrivateDatabase("user-a");

    expect(database.withTransactionAsync).toHaveBeenCalledTimes(1);
    expect(database.runAsync).toHaveBeenCalledWith(
      "UPDATE cache_entries SET entity_id = ? || ':' || entity_id WHERE instr(entity_id, ':') = 0",
      "user-a"
    );
    expect(database.execAsync).not.toHaveBeenCalledWith(
      "DELETE FROM cache_entries; DELETE FROM outbox_items; DELETE FROM sync_metadata;"
    );
  });
});
