import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render } from "@testing-library/react-native";
import { Text } from "react-native";

import { OfflineSyncProvider } from "./offline-sync-provider";
import { updateClientTransferNotes } from "@mobile/features/client/client.service";

const mockPending = jest.fn();
const mockNextRetryAt = jest.fn();
let mockUserId = "user-a";

jest.mock("@mobile/features/auth", () => ({
  useAuth: () => ({ status: "authenticated", user: { id: mockUserId } })
}));
jest.mock("@mobile/features/event-context", () => ({
  useActiveEvent: () => ({ membership: { eventId: "event-a" } })
}));
jest.mock("@mobile/features/network", () => ({
  useNetwork: () => ({ status: "online" })
}));
jest.mock("@mobile/features/client/client.service", () => ({
  updateClientTransferNotes: jest.fn()
}));
jest.mock("@mobile/storage", () => ({
  outbox: {
    nextRetryAt: (...args: unknown[]) => mockNextRetryAt(...args),
    pending: (...args: unknown[]) => mockPending(...args),
    setStatus: jest.fn()
  }
}));

describe("OfflineSyncProvider", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    mockUserId = "user-a";
    jest.mocked(updateClientTransferNotes).mockClear();
    jest.setSystemTime(new Date("2026-09-01T10:00:00.000Z"));
    mockPending.mockReset().mockResolvedValue([]);
    mockNextRetryAt
      .mockReset()
      .mockResolvedValueOnce("2026-09-01T10:02:00.000Z")
      .mockResolvedValue(null);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("processes a due retry while connectivity remains online", async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } }
    });
    const view = await render(
      <QueryClientProvider client={queryClient}>
        <OfflineSyncProvider>
          <Text>content</Text>
        </OfflineSyncProvider>
      </QueryClientProvider>
    );

    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(mockPending).toHaveBeenCalledTimes(1);

    await act(async () => {
      await jest.advanceTimersByTimeAsync(120_000);
      await Promise.resolve();
    });
    expect(mockPending).toHaveBeenCalledTimes(2);
    await view.unmount();
  });

  it("does not submit an old user's pending read after an account switch", async () => {
    let resolve!: (items: unknown[]) => void;
    mockPending
      .mockReset()
      .mockImplementationOnce(
        () =>
          new Promise((done) => {
            resolve = done;
          })
      )
      .mockResolvedValue([]);
    const queryClient = new QueryClient();
    const content = () => (
      <QueryClientProvider client={queryClient}>
        <OfflineSyncProvider>
          <Text>content</Text>
        </OfflineSyncProvider>
      </QueryClientProvider>
    );
    const view = await render(content());
    mockUserId = "user-b";
    await view.rerender(content());
    await act(async () =>
      resolve([
        {
          id: "old",
          eventId: "event-a",
          kind: "client_note_update",
          payload: { notes: "private" }
        }
      ])
    );
    expect(mockPending).toHaveBeenCalledTimes(2);
    expect(updateClientTransferNotes).not.toHaveBeenCalled();
    await view.unmount();
  });
});
