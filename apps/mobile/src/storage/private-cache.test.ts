import { cachedRequest, privateCache } from "./private-cache";

jest.mock("./private-database", () => ({
  getPrivateDatabase: jest.fn()
}));

describe("cachedRequest", () => {
  afterEach(() => {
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
});
