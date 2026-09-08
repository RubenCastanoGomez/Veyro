import {
  cachedRequest,
  privateCache,
  setPrivateCacheUser
} from "./private-cache";
import { getPrivateDatabase } from "./private-database";

jest.mock("./private-database", () => ({
  getPrivateDatabase: jest.fn()
}));

describe("cachedRequest", () => {
  beforeEach(() => setPrivateCacheUser("user-a"));

  afterEach(() => {
    setPrivateCacheUser(null);
    jest.restoreAllMocks();
  });

  it("does not block a successful response on cache persistence", async () => {
    jest
      .spyOn(privateCache, "set")
      .mockImplementation(() => new Promise<void>(() => undefined));

    await expect(
      cachedRequest({
        eventId: "event-1",
        fetcher: async () => ({ ok: true }),
        namespace: "test"
      })
    ).resolves.toEqual({ ok: true });
  });

  it("isolates rows for different users on the same event and entity", async () => {
    const getFirstAsync = jest
      .fn()
      .mockResolvedValueOnce({ payload: '{"owner":"a"}', expires_at: null })
      .mockResolvedValueOnce(null);
    jest.mocked(getPrivateDatabase).mockResolvedValue({
      getFirstAsync
    } as never);

    await expect(
      privateCache.get("event-1", "transfer", "same")
    ).resolves.toEqual({ owner: "a" });
    expect(getFirstAsync).toHaveBeenLastCalledWith(
      expect.any(String),
      "event-1",
      "transfer",
      "user-a:same"
    );

    setPrivateCacheUser("user-b");
    await expect(
      privateCache.get("event-1", "transfer", "same")
    ).resolves.toBeNull();
    expect(getFirstAsync).toHaveBeenLastCalledWith(
      expect.any(String),
      "event-1",
      "transfer",
      "user-b:same"
    );
  });

  it("fails closed when no authenticated cache owner is active", async () => {
    setPrivateCacheUser(null);
    await expect(privateCache.get("event-1", "transfer")).resolves.toBeNull();
    await expect(
      privateCache.set("event-1", "transfer", { sensitive: true })
    ).rejects.toThrow("private_cache_user_required");
  });

  it("discards a network response after an authenticated user switch", async () => {
    let resolve!: (value: { owner: string }) => void;
    const set = jest.spyOn(privateCache, "set");
    const get = jest.spyOn(privateCache, "get");
    const request = cachedRequest({
      eventId: "event-1",
      namespace: "transfer",
      fetcher: () =>
        new Promise<{ owner: string }>((done) => {
          resolve = done;
        })
    });
    setPrivateCacheUser("user-b");
    resolve({ owner: "a" });
    await expect(request).rejects.toThrow("private_cache_user_changed");
    expect(set).not.toHaveBeenCalled();
    expect(get).not.toHaveBeenCalled();
  });

  it("does not return a pending private read across logout and login", async () => {
    let resolve!: (value: { payload: string; expires_at: null }) => void;
    jest.mocked(getPrivateDatabase).mockResolvedValue({
      getFirstAsync: () =>
        new Promise((done) => {
          resolve = done;
        })
    } as never);
    const read = privateCache.get("event-1", "transfer");
    await Promise.resolve();
    setPrivateCacheUser(null);
    setPrivateCacheUser("user-a");
    resolve({ payload: '{"owner":"a"}', expires_at: null });
    await expect(read).resolves.toBeNull();
  });
});
